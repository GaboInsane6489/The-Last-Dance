export interface UserSettings {
  mouseSensitivity: number;
  invertY: boolean;
  masterVolume: number;
  muted: boolean;
  baseFov: number;
  highShadows: boolean;
  showFps: boolean;
}

export interface LifetimeStats {
  matchesCompleted: number;
  totalKills: number;
  totalDamage: number;
  totalCredits: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  mouseSensitivity: 1.0,
  invertY: false,
  masterVolume: 0.85,
  muted: false,
  baseFov: 75,
  highShadows: true,
  showFps: false,
};

export const DEFAULT_LIFETIME_STATS: LifetimeStats = {
  matchesCompleted: 0,
  totalKills: 0,
  totalDamage: 0,
  totalCredits: 0,
};

const SETTINGS_STORAGE_KEY = 'tld.userSettings.v1';
const STATS_STORAGE_KEY = 'tld.lifetimeStats.v1';

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback;
  return Math.floor(value);
}

export function sanitizeUserSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    mouseSensitivity: clampNumber(
      obj.mouseSensitivity,
      DEFAULT_USER_SETTINGS.mouseSensitivity,
      0.2,
      3.0
    ),
    invertY: readBoolean(obj.invertY, DEFAULT_USER_SETTINGS.invertY),
    masterVolume: clampNumber(obj.masterVolume, DEFAULT_USER_SETTINGS.masterVolume, 0, 1),
    muted: readBoolean(obj.muted, DEFAULT_USER_SETTINGS.muted),
    baseFov: Math.round(clampNumber(obj.baseFov, DEFAULT_USER_SETTINGS.baseFov, 60, 105)),
    highShadows: readBoolean(obj.highShadows, DEFAULT_USER_SETTINGS.highShadows),
    showFps: readBoolean(obj.showFps, DEFAULT_USER_SETTINGS.showFps),
  };
}

export function loadUserSettings(): UserSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_USER_SETTINGS };
    }
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed: unknown = JSON.parse(raw);
    return sanitizeUserSettings(parsed);
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveUserSettings(settings: UserSettings): UserSettings {
  const clean = sanitizeUserSettings(settings);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignorar errores de cuota o modo privado en localStorage
  }
  return clean;
}

export function loadLifetimeStats(): LifetimeStats {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_LIFETIME_STATS };
    }
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LIFETIME_STATS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_LIFETIME_STATS };
    }
    const obj = parsed as Record<string, unknown>;
    return {
      matchesCompleted: readNonNegativeInt(obj.matchesCompleted, 0),
      totalKills: readNonNegativeInt(obj.totalKills, 0),
      totalDamage: readNonNegativeInt(obj.totalDamage, 0),
      totalCredits: readNonNegativeInt(obj.totalCredits, 0),
    };
  } catch {
    return { ...DEFAULT_LIFETIME_STATS };
  }
}

export function addLifetimeStats(delta: Partial<LifetimeStats>): LifetimeStats {
  const current = loadLifetimeStats();
  const next: LifetimeStats = {
    matchesCompleted:
      current.matchesCompleted + readNonNegativeInt(delta.matchesCompleted, 0),
    totalKills: current.totalKills + readNonNegativeInt(delta.totalKills, 0),
    totalDamage: current.totalDamage + readNonNegativeInt(delta.totalDamage, 0),
    totalCredits: current.totalCredits + readNonNegativeInt(delta.totalCredits, 0),
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignorar errores de cuota o modo privado en localStorage
  }
  return next;
}
