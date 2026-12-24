import {
  SHOP_ITEMS,
  SHOP_MEDKIT_MAX,
  SHOP_MELEE_UPGRADE_MAX,
  getEffectiveFirearmStats,
  type FirearmId,
  type ShopItemId,
  type WeaponAmmoState,
  type WeaponId,
} from '@tld/shared';

interface ShopModalProps {
  credits: number;
  medkits: number;
  meleeUpgradeLevel: number;
  ownedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  weaponAmmo: WeaponAmmoState;
  damageBoostRemainingMs: number;
  staminaBoostRemainingMs: number;
  onBuy: (itemId: ShopItemId) => void;
  onClose: () => void;
}

const WEAPON_SHOP_IDS: ShopItemId[] = [
  'pistol',
  'ammo_pack',
  'shotgun',
  'shotgun_ammo',
  'smg',
  'smg_ammo',
];

const SUPPLY_SHOP_IDS: ShopItemId[] = [
  'medkit_pack',
  'damage_tonic',
  'stamina_tonic',
  'boots_upgrade',
];

const WEAPON_SLOT_LABEL: Record<FirearmId, string> = {
  pistol: '[2]',
  shotgun: '[3]',
  smg: '[4]',
};

const AMMO_TO_WEAPON: Partial<Record<ShopItemId, FirearmId>> = {
  ammo_pack: 'pistol',
  shotgun_ammo: 'shotgun',
  smg_ammo: 'smg',
};

const WEAPON_SHORT_NAME: Record<FirearmId, string> = {
  pistol: 'Pistola',
  shotgun: 'Escopeta',
  smg: 'SMG',
};

export function ShopModal({
  credits,
  medkits,
  meleeUpgradeLevel,
  ownedWeapons,
  weaponLevels,
  weaponAmmo,
  damageBoostRemainingMs,
  staminaBoostRemainingMs,
  onBuy,
  onClose,
}: ShopModalProps) {
  function renderItemRow(itemId: ShopItemId) {
    const item = SHOP_ITEMS[itemId];
    const isMedkitMax = itemId === 'medkit_pack' && medkits >= SHOP_MEDKIT_MAX;
    const isUpgradeMax =
      itemId === 'boots_upgrade' && meleeUpgradeLevel >= SHOP_MELEE_UPGRADE_MAX;

    const isFirearm =
      itemId === 'pistol' || itemId === 'shotgun' || itemId === 'smg';
    const isWeaponOwned = isFirearm && ownedWeapons.includes(itemId);

    const ammoTarget = AMMO_TO_WEAPON[itemId] ?? null;
    const ownsAmmoTarget =
      ammoTarget !== null && ownedWeapons.includes(ammoTarget);
    const isAmmoLocked = ammoTarget !== null && !ownsAmmoTarget;
    const ammoEffectiveMax =
      ammoTarget !== null
        ? getEffectiveFirearmStats(ammoTarget, weaponLevels[ammoTarget]).reserveMax
        : 0;
    const isAmmoMax =
      ammoTarget !== null &&
      ownsAmmoTarget &&
      weaponAmmo[ammoTarget].reserve >= ammoEffectiveMax;

    const isMaxed = isMedkitMax || isUpgradeMax || isAmmoMax;
    const canAfford = credits >= item.cost;
    const disabled = isMaxed || isWeaponOwned || isAmmoLocked || !canAfford;

    let statusBadge: string | null = null;
    if (itemId === 'medkit_pack') {
      statusBadge = `En mochila: ${medkits}/${SHOP_MEDKIT_MAX}`;
    } else if (itemId === 'boots_upgrade') {
      statusBadge = `Nivel: ${meleeUpgradeLevel}/${SHOP_MELEE_UPGRADE_MAX}`;
    } else if (itemId === 'damage_tonic' && damageBoostRemainingMs > 0) {
      statusBadge = `Activo: ${Math.ceil(damageBoostRemainingMs / 1000)}s`;
    } else if (itemId === 'stamina_tonic' && staminaBoostRemainingMs > 0) {
      statusBadge = `Activo: ${Math.ceil(staminaBoostRemainingMs / 1000)}s`;
    } else if (isFirearm) {
      statusBadge = isWeaponOwned
        ? `Desbloqueada ${WEAPON_SLOT_LABEL[itemId]}`
        : `Compra única ${WEAPON_SLOT_LABEL[itemId]}`;
    } else if (ammoTarget !== null) {
      statusBadge = ownsAmmoTarget
        ? `Reserva: ${weaponAmmo[ammoTarget].reserve}/${ammoEffectiveMax}`
        : `Requiere ${WEAPON_SHORT_NAME[ammoTarget]}`;
    }

    const buttonLabel = isWeaponOwned
      ? 'POSEÍDA'
      : isAmmoLocked
        ? 'BLOQ.'
        : isMaxed
          ? 'MÁX'
          : `${item.cost} ₡`;

    return (
      <div
        key={item.id}
        className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950/75 px-4 py-2.5"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-white">{item.name}</span>
            {statusBadge && (
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                {statusBadge}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400">{item.description}</p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBuy(item.id)}
          className={`shrink-0 rounded-lg px-3.5 py-2 font-mono text-xs font-bold transition ${
            disabled
              ? 'border border-zinc-800 bg-zinc-900 text-zinc-500 cursor-not-allowed'
              : 'bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer'
          }`}
        >
          {buttonLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-amber-400/30 bg-zinc-900/95 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-white">Tienda de Suministros</h2>
            <p className="text-xs text-zinc-400">
              Compras autoritativas de sesión · Botiquín portátil con Q
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-mono text-sm font-bold text-amber-300">
              {credits} ₡
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              Cerrar (B)
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90 px-1">
              Armas y Munición
            </h3>
            <div className="space-y-2">
              {WEAPON_SHOP_IDS.map((id) => renderItemRow(id))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/90 px-1">
              Suministros y Mejoras
            </h3>
            <div className="space-y-2">
              {SUPPLY_SHOP_IDS.map((id) => renderItemRow(id))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
