import { useId } from 'react';

// Curved "EXTRA REWARDS" ribbon shown above the home logo.
// Gold band, deep-brown text, with a shine sweep and sparkles.
const COLORS = {
  band: ['#ffe27a', '#ffb703', '#fb8500'],
  tail: '#c96a00',
  fold: '#8a4a00',
  edge: '#fff4c2',
  text: '#5a2d00',
  textStroke: '#fff4c2',
};

// Band: upper arc + lower arc, 30 units thick. Text follows the mid arc.
const BAND = 'M40,44 Q150,8 260,44 L260,74 Q150,38 40,74 Z';
const MID_ARC = 'M40,64 Q150,28 260,64';
const LEFT_TAIL = 'M48,52 L8,58 L22,72 L10,88 L48,82 Z';
const RIGHT_TAIL = 'M252,52 L292,58 L278,72 L290,88 L252,82 Z';
const LEFT_FOLD = 'M40,74 L48,82 L48,70 Z';
const RIGHT_FOLD = 'M260,74 L252,82 L252,70 Z';

export default function ExtraRewardsRibbon({ label = 'EXTRA REWARDS', width = 260 }) {
  const c = COLORS;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name) => `ribbon-${uid}-${name}`;

  return (
    <div style={{ position: 'relative', width, pointerEvents: 'none', userSelect: 'none' }}>
      <svg
        viewBox="0 0 300 96"
        width={width}
        style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 4px 6px rgba(2,48,71,0.25))' }}
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id={id('band')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.band[0]} />
            <stop offset="55%" stopColor={c.band[1]} />
            <stop offset="100%" stopColor={c.band[2]} />
          </linearGradient>
          <linearGradient id={id('shine')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fff" stopOpacity="0" />
            <stop offset="50%" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={id('clip')}>
            <path d={BAND} />
          </clipPath>
          <path id={id('arc')} d={MID_ARC} />
        </defs>

        {/* Tails behind the band */}
        <path d={LEFT_TAIL} fill={c.tail} />
        <path d={RIGHT_TAIL} fill={c.tail} />
        <path d={LEFT_FOLD} fill={c.fold} />
        <path d={RIGHT_FOLD} fill={c.fold} />

        {/* Band */}
        <path d={BAND} fill={`url(#${id('band')})`} stroke={c.edge} strokeWidth="2" strokeLinejoin="round" />

        {/* Glossy top highlight */}
        <path d="M44,47 Q150,13 256,47" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" />

        {/* Text on the arc */}
        <text
          fontFamily="inherit"
          fontSize="17"
          fontWeight="900"
          letterSpacing="2"
          fill={c.text}
          stroke={c.textStroke}
          strokeWidth="0.8"
          paintOrder="stroke"
        >
          <textPath href={`#${id('arc')}`} startOffset="50%" textAnchor="middle">
            {label}
          </textPath>
        </text>

        {/* Shine sweep, clipped to the band */}
        <g clipPath={`url(#${id('clip')})`}>
          <rect x="-80" y="0" width="60" height="96" fill={`url(#${id('shine')})`} transform="skewX(-20)">
            <animate attributeName="x" values="-80;380;380" keyTimes="0;0.55;1" dur="2.8s" repeatCount="indefinite" />
          </rect>
        </g>

        {/* Sparkles */}
        {[
          { x: 30, y: 30, s: 1, d: '0s' },
          { x: 272, y: 26, s: 0.8, d: '0.6s' },
          { x: 150, y: 6, s: 0.7, d: '1.2s' },
          { x: 214, y: 12, s: 0.55, d: '1.8s' },
        ].map((p, i) => (
          <path
            key={i}
            d="M0,-7 L1.6,-1.6 L7,0 L1.6,1.6 L0,7 L-1.6,1.6 L-7,0 L-1.6,-1.6 Z"
            fill="#fff8d6"
            transform={`translate(${p.x},${p.y}) scale(${p.s})`}
            opacity="0"
          >
            <animate attributeName="opacity" values="0;1;0" dur="1.8s" begin={p.d} repeatCount="indefinite" />
          </path>
        ))}
      </svg>
    </div>
  );
}
