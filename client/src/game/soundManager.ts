export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.85;
  private muted = false;
  private unlockBound = false;

  constructor() {
    this.bindGlobalUnlock();
  }

  private bindGlobalUnlock(): void {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.handleUserGesture, { passive: true });
    window.addEventListener('keydown', this.handleUserGesture, { passive: true });
    window.addEventListener('click', this.handleUserGesture, { passive: true });
  }

  private handleUserGesture = (): void => {
    this.unlock();
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  setMasterVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.85));
    this.masterVolume = clamped;
    if (this.masterGain) {
      this.masterGain.gain.value = clamped;
    }
  }

  private withAudio(play: (ctx: AudioContext, dest: AudioNode) => void): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const dest = this.masterGain;

    if (ctx.state === 'running') {
      play(ctx, dest);
      return;
    }

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (!this.muted && this.ctx === ctx && ctx.state === 'running') {
            play(ctx, dest);
          }
        })
        .catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    return buffer;
  }

  playSwing(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.09);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(860, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.09);
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      noise.connect(filter).connect(gain).connect(dest);
      noise.start(now);
    });
  }

  playKick(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Low whoosh on kick execution (won't mask kick impact)
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.14);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(380, now);
      filter.frequency.exponentialRampToValueAtTime(130, now + 0.14);
      filter.Q.value = 1.1;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.22, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      noise.connect(filter).connect(noiseGain).connect(dest);
      noise.start(now);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.13);

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.18, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(oscGain).connect(dest);
      osc.start(now);
      osc.stop(now + 0.15);
    });
  }

  playHit(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Punchy body thud (220 -> 70 Hz)
      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(220, now);
      body.frequency.exponentialRampToValueAtTime(70, now + 0.11);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.55, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      body.connect(bodyGain).connect(dest);
      body.start(now);
      body.stop(now + 0.13);

      // Crisp high/mid noise snap (1800 Hz bandpass)
      const snap = ctx.createBufferSource();
      snap.buffer = this.createNoiseBuffer(ctx, 0.065);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.Q.value = 1.1;

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.45, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      snap.connect(filter).connect(snapGain).connect(dest);
      snap.start(now);
    });
  }

  playKickHit(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Deep heavy bass boom (130 -> 35 Hz)
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(130, now);
      sub.frequency.exponentialRampToValueAtTime(35, now + 0.24);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.75, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      sub.connect(subGain).connect(dest);
      sub.start(now);
      sub.stop(now + 0.26);

      // Mid-low triangle punch
      const punch = ctx.createOscillator();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(175, now);
      punch.frequency.exponentialRampToValueAtTime(52, now + 0.15);

      const punchGain = ctx.createGain();
      punchGain.gain.setValueAtTime(0.38, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      punch.connect(punchGain).connect(dest);
      punch.start(now);
      punch.stop(now + 0.17);

      // Low-mid crunch impact
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.createNoiseBuffer(ctx, 0.12);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.12);
      filter.Q.value = 0.9;

      const crunchGain = ctx.createGain();
      crunchGain.gain.setValueAtTime(0.5, now);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      crunch.connect(filter).connect(crunchGain).connect(dest);
      crunch.start(now);
    });
  }

  playEnemyKill(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Punchy impact thud + snap
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(210, now);
      thud.frequency.exponentialRampToValueAtTime(58, now + 0.13);

      const thudGain = ctx.createGain();
      thudGain.gain.setValueAtTime(0.52, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      thud.connect(thudGain).connect(dest);
      thud.start(now);
      thud.stop(now + 0.15);

      const snap = ctx.createBufferSource();
      snap.buffer = this.createNoiseBuffer(ctx, 0.07);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2000, now);
      filter.Q.value = 1.2;

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.36, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      snap.connect(filter).connect(snapGain).connect(dest);
      snap.start(now);

      // Crisp ascending kill confirmation chime
      const notes = [440, 587.33, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + 0.025 + idx * 0.045;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.24, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.19);
      });
    });
  }

  playDamage(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Low gritty hit/thud
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.21);

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(680, now);
      lowpass.frequency.exponentialRampToValueAtTime(180, now + 0.21);

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.46, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(lowpass).connect(oscGain).connect(dest);
      osc.start(now);
      osc.stop(now + 0.23);

      const grit = ctx.createBufferSource();
      grit.buffer = this.createNoiseBuffer(ctx, 0.1);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.Q.value = 0.8;

      const gritGain = ctx.createGain();
      gritGain.gain.setValueAtTime(0.32, now);
      gritGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      grit.connect(bp).connect(gritGain).connect(dest);
      grit.start(now);
    });
  }

  playJump(isMantle = false): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isMantle ? 240 : 170, now);
      osc.frequency.exponentialRampToValueAtTime(isMantle ? 460 : 320, now + 0.09);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain).connect(dest);
      osc.start(now);
      osc.stop(now + 0.11);
    });
  }

  playSlide(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const duration = 0.35;

      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, duration);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + duration);
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter).connect(gain).connect(dest);
      noise.start(now);
    });
  }

  playVault(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Quick agile upward whoosh
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.14);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(1150, now + 0.13);
      filter.Q.value = 1.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.2, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      noise.connect(filter).connect(noiseGain).connect(dest);
      noise.start(now);

      // Light hand-plant thump
      const thump = ctx.createOscillator();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(185, now);
      thump.frequency.exponentialRampToValueAtTime(85, now + 0.08);

      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.2, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      thump.connect(thumpGain).connect(dest);
      thump.start(now);
      thump.stop(now + 0.1);
    });
  }

  playPickup(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const start = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.21);
      });
    });
  }

  playCrateOpen(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      // Metallic latch click
      const latch = ctx.createBufferSource();
      latch.buffer = this.createNoiseBuffer(ctx, 0.06);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.value = 2.0;

      const latchGain = ctx.createGain();
      latchGain.gain.setValueAtTime(0.28, now);
      latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      latch.connect(filter).connect(latchGain).connect(dest);
      latch.start(now);

      // Bright coin chime
      const notes = [987.77, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + 0.045 + idx * 0.055;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.23);
      });
    });
  }

  playBonus(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const chord = [440, 554.37, 659.25, 880, 1108.73];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + idx * 0.065;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    });
  }

  playObjectivePickup(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [880, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const start = now + idx * 0.065;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.2, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.14);
      });
    });
  }

  playObjectiveComplete(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [587.33, 739.99, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + idx * 0.065;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    });
  }

  playPortalUnlocked(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const chord = [440, 554.37, 659.25, 880];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + idx * 0.07;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.2, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    });
  }

  playVictory(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + idx * 0.09;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.46);
      });
    });
  }

  playTeamWipe(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [240, 190, 140];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const start = now + idx * 0.12;
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, start + 0.28);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.32);
      });
    });
  }

  playShopBuy(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [659.25, 880, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const start = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

        osc.connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.19);
      });
    });
  }

  playShopError(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [210, 165];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const start = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, start);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.1);

        osc.connect(filter).connect(gain).connect(dest);
        osc.start(start);
        osc.stop(start + 0.11);
      });
    });
  }

  playPistolShot(volumeScale = 1): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volumeScale));

      // Punchy low thump
      const thump = ctx.createOscillator();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(195, now);
      thump.frequency.exponentialRampToValueAtTime(42, now + 0.1);

      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.62 * vol, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      thump.connect(thumpGain).connect(dest);
      thump.start(now);
      thump.stop(now + 0.12);

      // Crisp short white-noise crack
      const crack = ctx.createBufferSource();
      crack.buffer = this.createNoiseBuffer(ctx, 0.085);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(750, now + 0.085);
      filter.Q.value = 0.85;

      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.55 * vol, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      crack.connect(filter).connect(crackGain).connect(dest);
      crack.start(now);
    });
  }

  playShotgunShot(volumeScale = 1): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volumeScale));

      // Deep heavy sub-bass boom
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.22);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.78 * vol, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      sub.connect(subGain).connect(dest);
      sub.start(now);
      sub.stop(now + 0.25);

      // Mid-low blast punch
      const punch = ctx.createOscillator();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(175, now);
      punch.frequency.exponentialRampToValueAtTime(45, now + 0.14);

      const punchGain = ctx.createGain();
      punchGain.gain.setValueAtTime(0.45 * vol, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      punch.connect(punchGain).connect(dest);
      punch.start(now);
      punch.stop(now + 0.16);

      // Wide filtered noise blast + tail
      const blast = ctx.createBufferSource();
      blast.buffer = this.createNoiseBuffer(ctx, 0.24);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.24);
      filter.Q.value = 0.7;

      const blastGain = ctx.createGain();
      blastGain.gain.setValueAtTime(0.68 * vol, now);
      blastGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      blast.connect(filter).connect(blastGain).connect(dest);
      blast.start(now);
    });
  }

  playSmgShot(volumeScale = 1): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volumeScale));

      // Tight, crisp, low-fatigue rapid pop
      const pop = ctx.createOscillator();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(265, now);
      pop.frequency.exponentialRampToValueAtTime(78, now + 0.055);

      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.36 * vol, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      pop.connect(popGain).connect(dest);
      pop.start(now);
      pop.stop(now + 0.065);

      const snap = ctx.createBufferSource();
      snap.buffer = this.createNoiseBuffer(ctx, 0.048);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(1050, now + 0.048);
      filter.Q.value = 1.1;

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.34 * vol, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

      snap.connect(filter).connect(snapGain).connect(dest);
      snap.start(now);
    });
  }

  playPistolEmpty(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;

      const click = ctx.createBufferSource();
      click.buffer = this.createNoiseBuffer(ctx, 0.03);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.Q.value = 3.0;

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.28, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

      click.connect(filter).connect(clickGain).connect(dest);
      click.start(now);

      const ping = ctx.createOscillator();
      ping.type = 'square';
      ping.frequency.setValueAtTime(1450, now);
      ping.frequency.exponentialRampToValueAtTime(920, now + 0.028);

      const pingGain = ctx.createGain();
      pingGain.gain.setValueAtTime(0.12, now);
      pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

      ping.connect(pingGain).connect(dest);
      ping.start(now);
      ping.stop(now + 0.035);
    });
  }

  playReload(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const clicks = [
        { offset: 0, freq: 1850, gain: 0.24 },
        { offset: 0.11, freq: 2650, gain: 0.3 },
      ];

      for (const item of clicks) {
        const start = now + item.offset;
        const noise = ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(ctx, 0.045);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(item.freq, start);
        filter.Q.value = 2.4;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(item.gain, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.045);

        noise.connect(filter).connect(gain).connect(dest);
        noise.start(start);
      }
    });
  }

  playLevelUp(): void {
    this.withAudio((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.065;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        const overtone = ctx.createOscillator();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.24, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

        const overGain = ctx.createGain();
        overGain.gain.setValueAtTime(0.08, start);
        overGain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);

        osc.connect(gain).connect(dest);
        overtone.connect(overGain).connect(dest);

        osc.start(start);
        osc.stop(start + 0.36);
        overtone.start(start);
        overtone.stop(start + 0.26);
      });
    });
  }

  dispose(): void {
    if (typeof window !== 'undefined' && this.unlockBound) {
      window.removeEventListener('pointerdown', this.handleUserGesture);
      window.removeEventListener('keydown', this.handleUserGesture);
      window.removeEventListener('click', this.handleUserGesture);
      this.unlockBound = false;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
