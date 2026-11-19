import { COLORS } from '../game/constants';
import { formatGd } from '../gd';

// Round "G$" token mark.
export function GdIcon({ size = 18 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.brightMarine})`,
        color: 'white',
        fontSize: Math.round(size * 0.42),
        fontWeight: 900,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        letterSpacing: -0.5,
      }}
    >
      G$
    </span>
  );
}

// Compact G$ balance pill. Clickable when onClick is given.
export function GdBalancePill({ balance, onClick, label = 'G$' }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      style={{
        background: 'white',
        borderRadius: 14,
        padding: '8px 12px',
        boxShadow: '0 4px 16px rgba(2,48,71,0.10)',
        border: `2px solid ${COLORS.blueGreen}33`,
        display: 'flex',
        alignItems: 'center',
        width: 'fit-content',
        gap: 6,
        cursor: onClick ? 'pointer' : 'default',
        font: 'inherit',
      }}
    >
      <GdIcon size={18} />
      <span style={{ fontSize: 14, fontWeight: 800, color: COLORS.deepSpace, letterSpacing: 0.3 }}>
        {formatGd(balance, { maxDecimals: 0 })}
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.deepSpace, opacity: 0.5 }}>{label}</span>
      {onClick && (
        <span
          style={{
            marginLeft: 2,
            width: 18,
            height: 18,
            borderRadius: 6,
            background: COLORS.blueGreen,
            color: 'white',
            fontSize: 14,
            fontWeight: 900,
            lineHeight: '18px',
            textAlign: 'center',
          }}
        >
          +
        </span>
      )}
    </Tag>
  );
}
