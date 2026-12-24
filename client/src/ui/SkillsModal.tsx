import { useState } from 'react';
import {
  MAX_GLOBAL_SKILL_LEVEL,
  MAX_PLAYER_HP,
  MAX_WEAPON_LEVEL,
  MOBILITY_STEP,
  PLAYER_ATTACK_DAMAGE,
  TACTICS_CREDITS_STEP,
  VITALITY_HP_PER_LEVEL,
  getEffectiveFirearmStats,
  getMeleeWeaponBonus,
  getWeaponUpgradeCost,
  getXpToNextLevel,
  isFirearm,
  type GlobalSkillBranch,
  type PlayerSkillState,
  type WeaponId,
} from '@tld/shared';

interface SkillsModalProps {
  level: number;
  xp: number;
  skillPoints: number;
  credits: number;
  skills: PlayerSkillState;
  ownedWeapons: WeaponId[];
  onUpgradeGlobal: (branch: GlobalSkillBranch) => void;
  onUpgradeWeapon: (weaponId: WeaponId) => void;
  onClose: () => void;
}

type SkillsTab = 'global' | 'weapons';

interface GlobalBranchMeta {
  id: GlobalSkillBranch;
  name: string;
  accent: string;
  barColor: string;
  currentText: (level: number) => string;
  nextText: (nextLevel: number) => string;
}

const GLOBAL_BRANCHES: GlobalBranchMeta[] = [
  {
    id: 'vitality',
    name: 'Vitalidad',
    accent: 'text-emerald-300',
    barColor: 'bg-emerald-400',
    currentText: (lvl) =>
      `HP máx.: ${MAX_PLAYER_HP + lvl * VITALITY_HP_PER_LEVEL} (+${lvl * VITALITY_HP_PER_LEVEL})`,
    nextText: (next) =>
      `Siguiente: ${MAX_PLAYER_HP + next * VITALITY_HP_PER_LEVEL} HP máx. (+${VITALITY_HP_PER_LEVEL} y curación inmediata)`,
  },
  {
    id: 'mobility',
    name: 'Parkour / Stamina',
    accent: 'text-sky-300',
    barColor: 'bg-sky-400',
    currentText: (lvl) =>
      `-${Math.round(lvl * MOBILITY_STEP * 100)}% consumo · +${Math.round(lvl * MOBILITY_STEP * 100)}% regen stamina`,
    nextText: (next) =>
      `Siguiente: -${Math.round(next * MOBILITY_STEP * 100)}% consumo · +${Math.round(next * MOBILITY_STEP * 100)}% regen stamina`,
  },
  {
    id: 'tactics',
    name: 'Táctica / Economía',
    accent: 'text-amber-300',
    barColor: 'bg-amber-400',
    currentText: (lvl) =>
      `+${Math.round(lvl * TACTICS_CREDITS_STEP * 100)}% créditos ganados`,
    nextText: (next) =>
      `Siguiente: +${Math.round(next * TACTICS_CREDITS_STEP * 100)}% créditos en bajas, cajas y objetivos`,
  },
];

const WEAPON_CARDS: Array<{ id: WeaponId; slot: string; name: string }> = [
  { id: 'melee', slot: '[1]', name: 'Melee' },
  { id: 'pistol', slot: '[2]', name: 'Pistola' },
  { id: 'shotgun', slot: '[3]', name: 'Escopeta' },
  { id: 'smg', slot: '[4]', name: 'SMG' },
];

export function SkillsModal({
  level,
  xp,
  skillPoints,
  credits,
  skills,
  ownedWeapons,
  onUpgradeGlobal,
  onUpgradeWeapon,
  onClose,
}: SkillsModalProps) {
  const [tab, setTab] = useState<SkillsTab>('global');
  const xpTarget = getXpToNextLevel(level);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-sky-400/30 bg-zinc-900/95 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-white">Habilidades y Mejoras</h2>
            <p className="text-xs text-zinc-400">
              Nivel {level} · {xp}/{xpTarget} XP para el siguiente punto
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-bold text-sky-200">
              {skillPoints} {skillPoints === 1 ? 'pt' : 'pts'}
            </div>
            <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-bold text-amber-300">
              {credits} ₡
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              Cerrar (K)
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-zinc-800 bg-zinc-950/50 px-5 py-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setTab('global')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'global'
                ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200'
                : 'border border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Habilidades Globales</span>
            {skillPoints > 0 && (
              <span className="rounded-full bg-sky-400 px-1.5 py-0.2 font-mono text-[10px] font-bold text-zinc-950">
                +{skillPoints}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('weapons')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'weapons'
                ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
                : 'border border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Mejoras de Armas
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-3">
          {tab === 'global' ? (
            GLOBAL_BRANCHES.map((branch) => {
              const lvl = skills.global[branch.id];
              const isMax = lvl >= MAX_GLOBAL_SKILL_LEVEL;
              const canUpgrade = !isMax && skillPoints >= 1;

              return (
                <div
                  key={branch.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950/75 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className={`text-sm font-bold ${branch.accent}`}>
                        {branch.name}
                      </span>
                      <span className="font-mono text-xs text-zinc-400">
                        {lvl}/{MAX_GLOBAL_SKILL_LEVEL}
                      </span>
                    </div>

                    {/* Visual node bars */}
                    <div className="flex items-center gap-1.5 max-w-[160px]">
                      {Array.from({ length: MAX_GLOBAL_SKILL_LEVEL }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-2 flex-1 rounded-full ${
                            idx < lvl ? branch.barColor : 'bg-zinc-800'
                          }`}
                        />
                      ))}
                    </div>

                    <p className="text-xs text-zinc-200">{branch.currentText(lvl)}</p>
                    {!isMax && (
                      <p className="text-[11px] text-zinc-400">
                        {branch.nextText(lvl + 1)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!canUpgrade}
                    onClick={() => onUpgradeGlobal(branch.id)}
                    className={`shrink-0 rounded-lg px-3.5 py-2 font-mono text-xs font-bold transition ${
                      canUpgrade
                        ? 'bg-sky-400 text-zinc-950 hover:bg-sky-300 cursor-pointer'
                        : 'border border-zinc-800 bg-zinc-900 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'MÁX' : 'Mejorar (1 pt)'}
                  </button>
                </div>
              );
            })
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {WEAPON_CARDS.map((card) => {
                const owned = ownedWeapons.includes(card.id);
                const lvl = skills.weaponLevels[card.id];
                const isMax = lvl >= MAX_WEAPON_LEVEL;
                const cost = getWeaponUpgradeCost(lvl);
                const canUpgrade =
                  owned && !isMax && cost !== null && credits >= cost;

                const meleeCurr = !isFirearm(card.id)
                  ? getMeleeWeaponBonus(lvl)
                  : null;
                const meleeNext =
                  !isFirearm(card.id) && !isMax
                    ? getMeleeWeaponBonus(lvl + 1)
                    : null;

                const gunCurr = isFirearm(card.id)
                  ? getEffectiveFirearmStats(card.id, lvl)
                  : null;
                const gunNext =
                  isFirearm(card.id) && !isMax
                    ? getEffectiveFirearmStats(card.id, lvl + 1)
                    : null;

                return (
                  <div
                    key={card.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950/75 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-zinc-400">
                          {card.slot}
                        </span>
                        <span className="text-sm font-bold text-white">
                          {card.name}
                        </span>
                        {owned ? (
                          <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                            Nv. {lvl}/{MAX_WEAPON_LEVEL}
                          </span>
                        ) : (
                          <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-400">
                            No comprada (Tienda B)
                          </span>
                        )}
                      </div>

                      {meleeCurr && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300 font-mono">
                          <span>
                            Daño:{' '}
                            <strong className="text-white">
                              {Math.round(PLAYER_ATTACK_DAMAGE * meleeCurr.damageMult)}
                            </strong>
                            {meleeNext && (
                              <span className="text-emerald-300">
                                {' '}
                                → {Math.round(PLAYER_ATTACK_DAMAGE * meleeNext.damageMult)}
                              </span>
                            )}
                          </span>
                          <span>
                            Empuje:{' '}
                            <strong className="text-white">
                              +{Math.round((meleeCurr.knockbackMult - 1) * 100)}%
                            </strong>
                            {meleeNext && (
                              <span className="text-emerald-300">
                                {' '}
                                → +{Math.round((meleeNext.knockbackMult - 1) * 100)}%
                              </span>
                            )}
                          </span>
                        </div>
                      )}

                      {gunCurr && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300 font-mono">
                          <span>
                            Daño:{' '}
                            <strong className="text-white">
                              {gunCurr.damage}
                              {gunCurr.pellets > 1 ? `×${gunCurr.pellets}` : ''}
                            </strong>
                            {gunNext && (
                              <span className="text-emerald-300">
                                {' '}
                                → {gunNext.damage}
                                {gunNext.pellets > 1 ? `×${gunNext.pellets}` : ''}
                              </span>
                            )}
                          </span>
                          <span>
                            Cargador:{' '}
                            <strong className="text-white">
                              {gunCurr.magSize}/{gunCurr.reserveMax}
                            </strong>
                            {gunNext && (
                              <span className="text-emerald-300">
                                {' '}
                                → {gunNext.magSize}/{gunNext.reserveMax}
                              </span>
                            )}
                          </span>
                          <span>
                            Recarga:{' '}
                            <strong className="text-white">
                              {(gunCurr.reloadDurationMs / 1000).toFixed(2)}s
                            </strong>
                            {gunNext && (
                              <span className="text-emerald-300">
                                {' '}
                                → {(gunNext.reloadDurationMs / 1000).toFixed(2)}s
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={() => onUpgradeWeapon(card.id)}
                      className={`shrink-0 rounded-lg px-3.5 py-2 font-mono text-xs font-bold transition ${
                        canUpgrade
                          ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer'
                          : 'border border-zinc-800 bg-zinc-900 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {!owned
                        ? 'BLOQ.'
                        : isMax || cost === null
                          ? 'MÁX'
                          : `Mejorar (${cost} ₡)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
