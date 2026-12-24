import {
  PISTOL_STATS,
  SHOP_ITEMS,
  SHOP_MEDKIT_MAX,
  SHOP_MELEE_UPGRADE_MAX,
  type ShopItemId,
} from '@tld/shared';

interface ShopModalProps {
  credits: number;
  medkits: number;
  meleeUpgradeLevel: number;
  ownsPistol: boolean;
  pistolReserveAmmo: number;
  damageBoostRemainingMs: number;
  staminaBoostRemainingMs: number;
  onBuy: (itemId: ShopItemId) => void;
  onClose: () => void;
}

const SHOP_LIST = Object.values(SHOP_ITEMS);

export function ShopModal({
  credits,
  medkits,
  meleeUpgradeLevel,
  ownsPistol,
  pistolReserveAmmo,
  damageBoostRemainingMs,
  staminaBoostRemainingMs,
  onBuy,
  onClose,
}: ShopModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/30 bg-zinc-900/95 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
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

        <div className="p-4 space-y-2.5">
          {SHOP_LIST.map((item) => {
            const isMedkitMax =
              item.id === 'medkit_pack' && medkits >= SHOP_MEDKIT_MAX;
            const isUpgradeMax =
              item.id === 'boots_upgrade' &&
              meleeUpgradeLevel >= SHOP_MELEE_UPGRADE_MAX;
            const isPistolOwned = item.id === 'pistol' && ownsPistol;
            const isAmmoLocked = item.id === 'ammo_pack' && !ownsPistol;
            const isAmmoMax =
              item.id === 'ammo_pack' &&
              ownsPistol &&
              pistolReserveAmmo >= PISTOL_STATS.reserveMax;
            const isMaxed = isMedkitMax || isUpgradeMax || isAmmoMax;
            const canAfford = credits >= item.cost;
            const disabled =
              isMaxed || isPistolOwned || isAmmoLocked || !canAfford;

            let statusBadge: string | null = null;
            if (item.id === 'medkit_pack') {
              statusBadge = `En mochila: ${medkits}/${SHOP_MEDKIT_MAX}`;
            } else if (item.id === 'boots_upgrade') {
              statusBadge = `Nivel: ${meleeUpgradeLevel}/${SHOP_MELEE_UPGRADE_MAX}`;
            } else if (item.id === 'damage_tonic' && damageBoostRemainingMs > 0) {
              statusBadge = `Activo: ${Math.ceil(damageBoostRemainingMs / 1000)}s`;
            } else if (item.id === 'stamina_tonic' && staminaBoostRemainingMs > 0) {
              statusBadge = `Activo: ${Math.ceil(staminaBoostRemainingMs / 1000)}s`;
            } else if (item.id === 'pistol') {
              statusBadge = ownsPistol ? 'Desbloqueada [2]' : 'Compra única';
            } else if (item.id === 'ammo_pack') {
              statusBadge = ownsPistol
                ? `Reserva: ${pistolReserveAmmo}/${PISTOL_STATS.reserveMax}`
                : 'Requiere Pistola';
            }

            const buttonLabel = isPistolOwned
              ? 'POSEÍDA'
              : isAmmoLocked
                ? 'BLOQ.'
                : isMaxed
                  ? 'MÁX'
                  : `${item.cost} ₡`;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950/75 px-4 py-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {item.name}
                    </span>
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
          })}
        </div>
      </div>
    </div>
  );
}
