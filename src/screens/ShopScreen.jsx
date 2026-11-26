import { useState } from 'react';
import { parseUnits } from 'viem';
import { COLORS } from '../game/constants';
import BackButton from '../components/BackButton';
import { GdBalancePill } from '../components/GdBadge';
import { GD_ITEM_PRICES, MYSTERY_BOX_ITEM_TYPE } from '../constants';
import { useTokenBalances } from '../hooks/useTokenBalances';
import { NOT_ENOUGH_GD } from '../hooks/usePlayGame';
import { formatGd } from '../gd';

const SHOP_ITEMS = [
  {
    id: 'energy10',
    itemTypeId: 2,
    icon: '⚡',
    name: '10 Energy',
    desc: 'Refill 10 plays instantly',
    usdPrice: '0.07',
    color: COLORS.amber,
    amount: 10,
    isBuyable: true,
  },
  {
    id: 'energy25',
    itemTypeId: 3,
    icon: '⚡',
    name: '25 Energy',
    desc: 'Best value for regular players',
    usdPrice: '0.15',
    color: COLORS.orange,
    amount: 25,
    badge: 'Popular',
    isBuyable: true,
  },
  {
    id: 'energy50',
    itemTypeId: 4,
    icon: '⚡',
    name: '50 Energy',
    desc: 'Stock up and play all day',
    usdPrice: '0.25',
    color: COLORS.blueGreen,
    amount: 50,
    badge: 'Best Value',
    isBuyable: true,
  },
  {
    id: 'mysterybox',
    itemTypeId: MYSTERY_BOX_ITEM_TYPE,
    icon: '🎁',
    name: 'Mystery Box',
    desc: 'Energy, boosts or up to 100 G$',
    usdPrice: '0.20',
    color: COLORS.brightMarine,
    amount: null,
    isBuyable: true,
  },
];

export default function ShopScreen({
  onGoHome,
  onAddEnergy,
  buyItem,
  balanceError,
  resetBalanceError,
  onGetGd,
  onOpenProfile,
}) {
  const [buyingId, setBuyingId] = useState(null);
  const [successItem, setSuccessItem] = useState(null);
  const { gdBalance, refetch: refetchBalances } = useTokenBalances();

  // Static G$ prices ($1 = 10,000 G$), same as the on-chain priceByItem.
  const gdPrices = Object.fromEntries(
    SHOP_ITEMS.map((item) => [item.id, parseUnits(String(GD_ITEM_PRICES[item.itemTypeId]), 18)])
  );

  async function handleBuy(item) {
    if (buyingId) return;
    resetBalanceError();
    setBuyingId(item.id);
    const success = await buyItem(item.itemTypeId);
    setBuyingId(null);
    refetchBalances();
    if (success) {
      setSuccessItem(item);
      onAddEnergy();
    }
  }

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(160deg, #e8f4fd 0%, #f5f9ff 100%)',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div
        style={{
          background: 'white',
          boxShadow: '0 2px 8px rgba(2,48,71,0.08)',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <BackButton onGoHome={onGoHome} />
        <span style={{ fontSize: 18, fontWeight: 800, color: COLORS.deepSpace }}>Shop</span>
        <div style={{ marginLeft: 'auto' }}>
          <GdBalancePill balance={gdBalance} onClick={onGetGd} />
        </div>
      </div>

      {/* Info box */}
      <div
        style={{
          margin: '16px 16px 4px',
          background: '#e0f2fe',
          border: '1.5px solid #7dd3fc',
          borderRadius: 12,
          padding: '10px 14px',
          fontSize: 12,
          color: '#0c4a6e',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span style={{ fontSize: 16 }}>ℹ️</span>
        <span style={{ flex: 1 }}>Energy is bought with G$ (GoodDollar). Need more G$? Convert your stablecoins.</span>
        <button
          onClick={onGetGd}
          style={{
            background: COLORS.brightMarine,
            color: 'white',
            border: 'none',
            borderRadius: 8,
            padding: '6px 10px',
            fontSize: 11,
            fontWeight: 800,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          Get G$
        </button>
      </div>

      {/* Balance error */}
      {balanceError && (
        <div
          style={{
            margin: '16px 16px 4px',
            background: '#fee2e2',
            border: '1.5px solid #fca5a5',
            borderRadius: 12,
            padding: '10px 14px',
            fontSize: 12,
            color: '#991b1b',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ flex: 1 }}>{balanceError}</span>
          {balanceError === NOT_ENOUGH_GD && (
            <button
              onClick={onGetGd}
              style={{
                background: '#991b1b',
                color: 'white',
                border: 'none',
                borderRadius: 8,
                padding: '6px 10px',
                fontSize: 11,
                fontWeight: 800,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Get G$
            </button>
          )}
        </div>
      )}

      {/* Items */}
      <div style={{ padding: '12px 16px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {SHOP_ITEMS.map(item => (
          <ShopItemCard
            key={item.id}
            item={item}
            gdPrice={gdPrices[item.id]}
            buying={buyingId === item.id}
            disabled={!!buyingId}
            onBuy={() => handleBuy(item)}
          />
        ))}
      </div>

      {/* Success popup */}
      {successItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(2,48,71,0.55)',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              background: 'white',
              borderRadius: 24,
              padding: '40px 36px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20,
              minWidth: 280,
              maxWidth: 340,
              boxShadow: '0 24px 64px rgba(2,48,71,0.2)',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#dcfce7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
              }}
            >
              ✅
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 700,
                color: '#0f172a',
                textAlign: 'center',
                lineHeight: 1.4,
              }}
            >
              {successItem.itemTypeId === MYSTERY_BOX_ITEM_TYPE
                ? 'You have bought a Mystery Box. Open it from your Profile.'
                : `You have bought ${successItem.amount} energy. You can play more.`}
            </p>
            {successItem.itemTypeId === MYSTERY_BOX_ITEM_TYPE && (
              <button
                onClick={() => {
                  setSuccessItem(null);
                  onOpenProfile();
                }}
                style={{
                  background: `linear-gradient(135deg, ${COLORS.brightMarine}, ${COLORS.brightMarine}bb)`,
                  color: 'white',
                  border: 'none',
                  borderRadius: 12,
                  padding: '12px 28px',
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: 'pointer',
                  marginBottom: -8,
                }}
              >
                Open it now
              </button>
            )}
            <button
              onClick={() => setSuccessItem(null)}
              style={{
                background: `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.blueGreen}bb)`,
                color: 'white',
                border: 'none',
                borderRadius: 12,
                padding: '12px 28px',
                fontSize: 15,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ShopItemCard({ item, gdPrice, buying, disabled, onBuy }) {
  return (
    <div
      style={{
        background: 'white',
        borderRadius: 18,
        padding: '16px 18px',
        boxShadow: '0 4px 16px rgba(2,48,71,0.07)',
        border: `2px solid ${item.color}22`,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Color accent strip */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 5,
          background: item.color,
          borderRadius: '18px 0 0 18px',
        }}
      />

      {/* Icon */}
      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: 14,
          background: `${item.color}22`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 26,
          flexShrink: 0,
          marginLeft: 8,
        }}
      >
        {item.icon}
      </div>

      {/* Info */}
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: COLORS.deepSpace }}>{item.name}</span>
          {item.badge && (
            <span
              style={{
                fontSize: 9,
                fontWeight: 700,
                background: item.color,
                color: 'white',
                borderRadius: 5,
                padding: '1px 6px',
                letterSpacing: 0.3,
              }}
            >
              {item.badge}
            </span>
          )}
        </div>
        <div style={{ fontSize: 12, color: COLORS.deepSpace, opacity: 0.55 }}>{item.desc}</div>
      </div>

      {/* Price + button */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
        {item.isBuyable ? (
          <>
          <div style={{ textAlign: 'right', lineHeight: 1.1 }}>
            <div style={{ fontSize: 18, fontWeight: 900, color: item.color }}>
              {gdPrice != null ? `${formatGd(gdPrice, { maxDecimals: 0 })} G$` : '…'}
            </div>
            <div style={{ fontSize: 10, fontWeight: 600, color: COLORS.deepSpace, opacity: 0.45 }}>
              ≈ ${item.usdPrice}
            </div>
          </div>
          <button
            onClick={onBuy}
            disabled={disabled || gdPrice == null}
            style={{
              background: `linear-gradient(135deg, ${item.color}, ${item.color}bb)`,
              color: 'white',
              border: 'none',
              borderRadius: 10,
              padding: '6px 14px',
              fontSize: 11,
              fontWeight: 700,
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.65 : 1,
              letterSpacing: 0.3,
            }}
          >
            {buying ? 'Buying...' : 'Buy'}
          </button>
        </>
        ) : (
          <span style={{
              fontSize: 12,
              fontWeight: 600,
              color: COLORS.deepSpace,
            }}
          >
            Coming Soon
          </span>

        )}
      </div>
    </div>
  );
}
