import { useState } from 'react';
import { COLORS } from '../game/constants';
import { GdIcon } from './GdBadge';
import { DEFAULT_CONVERT_CONFIG, GD_ITEM_PRICES } from '../constants';
import { markGdIntroSeen } from '../gdIntro';

const ENERGY_PACKS = [
  { energy: 1, item: 1 },
  { energy: 10, item: 2 },
  { energy: 25, item: 3 },
  { energy: 50, item: 4 },
];

function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}

function buildSlides(rates, rewardSymbol) {
  const gdRewards = rewardSymbol === 'G$';
  return [
    {
      icon: <GdIcon size={64} />,
      tag: "WHAT'S NEW",
      title: 'BlockFall now runs on G$',
      body: (
        <>
          We switched to <b>GoodDollar (G$)</b>, a token on Celo built to share value with everyone.
          <ul style={listStyle}>
            <li>Energy is now bought with <b>G$</b></li>
            {gdRewards ? (
              <li>Daily rewards are now paid in <b>G$</b></li>
            ) : (
              <li>Daily rewards are still paid in <b>{rewardSymbol}</b> for now</li>
            )}
            <li>Your G$ balance is shown on the home screen</li>
          </ul>
        </>
      ),
    },
    {
      icon: <span style={{ fontSize: 56 }}>⚡</span>,
      tag: 'ENERGY',
      title: 'Buy energy with G$',
      body: (
        <>
          Every game uses 1 energy. Top up in the Shop:
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
            {ENERGY_PACKS.map((p) => (
              <div
                key={p.energy}
                style={{
                  background: '#f1f8fc',
                  borderRadius: 10,
                  padding: '8px 10px',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.6 }}>⚡ {p.energy} energy</div>
                <div style={{ fontSize: 15, fontWeight: 900, color: COLORS.deepSpace }}>{fmt(GD_ITEM_PRICES[p.item])} G$</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>Free daily check-in energy works the same as before.</div>
        </>
      ),
    },
    {
      icon: <span style={{ fontSize: 56 }}>🔄</span>,
      tag: 'GET G$',
      title: 'Convert in 2 steps',
      body: (
        <>
          On <b>Get G$</b>, swap USDT, USDC or USDm for G$, or G$ back to stablecoin.
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
            <div style={{ background: '#f1f8fc', borderRadius: 10, padding: '6px 8px', fontSize: 12 }}>
              Buy G$
              <div style={{ fontWeight: 900, fontSize: 13 }}>$1 → {fmt(Number(rates.buy))} G$</div>
            </div>
            <div style={{ background: '#f1f8fc', borderRadius: 10, padding: '6px 8px', fontSize: 12 }}>
              Sell G$
              <div style={{ fontWeight: 900, fontSize: 13 }}>{fmt(Number(rates.sell))} G$ → $1</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10, textAlign: 'left' }}>
            <StepRow n={1} title="Deposit" text="Confirm a transaction that sends the token you convert." />
            <StepRow n={2} title="Claim" text="Confirm a second transaction to receive the other token." />
          </div>
          <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
            Keep about $0.01 of stablecoin for network fees. If you leave after step 1, your tokens wait for you under
            &ldquo;Ready to claim&rdquo;.
          </div>
        </>
      ),
    },
    {
      icon: <span style={{ fontSize: 56 }}>🏆</span>,
      tag: 'REWARDS',
      title: `Daily rewards in ${rewardSymbol}`,
      body: (
        <>
          {gdRewards ? (
            <>
              The top 25 players each day still share the prize pool. It is now paid in <b>G$</b>.
            </>
          ) : (
            <>
              The top 25 players each day share the prize pool, still paid in <b>{rewardSymbol}</b> for now.
              Energy you buy with G$ counts toward the pool too.
            </>
          )}
          <ul style={listStyle}>
            <li>Claim your rewards on the Profile page</li>
            {gdRewards && <li>Unclaimed rewards from before the switch can still be claimed</li>}
            <li>Read this guide again any time from Help</li>
          </ul>
        </>
      ),
    },
  ];
}

const listStyle = { textAlign: 'left', margin: '10px 0 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 };

function StepRow({ n, title, text }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#f1f8fc', borderRadius: 10, padding: '8px 10px' }}>
      <span
        style={{
          width: 22,
          height: 22,
          borderRadius: '50%',
          background: COLORS.brightMarine,
          color: 'white',
          fontSize: 12,
          fontWeight: 900,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {n}
      </span>
      <div>
        <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.deepSpace }}>{title}</div>
        <div style={{ fontSize: 12, opacity: 0.75 }}>{text}</div>
      </div>
    </div>
  );
}

/**
 * Multi-slide intro to the G$ switch. Shown once on first visit and from
 * Help / Get G$ on demand. `onGetGd` is omitted when the user isn't signed in.
 */
export default function GdIntroGuide({
  onClose,
  onGetGd,
  rates = DEFAULT_CONVERT_CONFIG.rates,
  rewardSymbol = DEFAULT_CONVERT_CONFIG.reward_token.symbol,
}) {
  const slides = buildSlides(rates, rewardSymbol);
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const isLast = index === slides.length - 1;

  function close() {
    markGdIntroSeen(rewardSymbol);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BlockFall now uses G$"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 960,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(2,48,71,0.6)',
        backdropFilter: 'blur(4px)',
        padding: 16,
        animation: 'gdFade 0.2s ease',
      }}
    >
      <div
        style={{
          background: 'white',
          borderRadius: 24,
          width: '100%',
          maxWidth: 360,
          maxHeight: '100%',
          overflowY: 'auto',
          boxShadow: '0 24px 64px rgba(2,48,71,0.25)',
          position: 'relative',
          animation: 'gdPop 0.25s ease',
        }}
      >
        <button
          onClick={close}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 32,
            height: 32,
            borderRadius: 10,
            border: 'none',
            background: COLORS.skyBlue + '33',
            color: COLORS.deepSpace,
            fontSize: 18,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          ×
        </button>

        <div
          style={{
            background: `linear-gradient(160deg, ${COLORS.skyBlue}44, #f5f9ff)`,
            padding: '32px 24px 18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            borderRadius: '24px 24px 0 0',
          }}
        >
          <div style={{ height: 64, display: 'flex', alignItems: 'center' }}>{slide.icon}</div>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: COLORS.brightMarine }}>{slide.tag}</span>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: COLORS.deepSpace, textAlign: 'center' }}>
            {slide.title}
          </h2>
        </div>

        <div
          key={index}
          style={{
            padding: '16px 24px 8px',
            fontSize: 14,
            lineHeight: 1.55,
            color: COLORS.deepSpace,
            textAlign: 'center',
            minHeight: 190,
            animation: 'gdSlide 0.2s ease',
          }}
        >
          {slide.body}
        </div>

        {/* Dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '8px 0 4px' }}>
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              style={{
                width: i === index ? 20 : 8,
                height: 8,
                borderRadius: 4,
                border: 'none',
                padding: 0,
                background: i === index ? COLORS.brightMarine : '#cbd5e1',
                transition: 'width 0.2s',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '12px 20px 20px' }}>
          {index > 0 && (
            <button onClick={() => setIndex(index - 1)} style={secondaryBtn}>
              Back
            </button>
          )}
          {!isLast && (
            <button onClick={() => setIndex(index + 1)} style={primaryBtn}>
              Next
            </button>
          )}
          {isLast && onGetGd && (
            <button
              onClick={() => {
                markGdIntroSeen(rewardSymbol);
                onGetGd();
              }}
              style={primaryBtn}
            >
              Get G$
            </button>
          )}
          {isLast && (
            <button onClick={close} style={onGetGd ? secondaryBtn : primaryBtn}>
              Got it
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes gdFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes gdPop { from { opacity: 0; transform: scale(0.94); } to { opacity: 1; transform: scale(1); } }
        @keyframes gdSlide { from { opacity: 0; transform: translateX(10px); } to { opacity: 1; transform: translateX(0); } }
      `}</style>
    </div>
  );
}

const primaryBtn = {
  flex: 1,
  background: `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.brightMarine})`,
  color: 'white',
  border: 'none',
  borderRadius: 12,
  padding: '12px 16px',
  fontSize: 15,
  fontWeight: 800,
  cursor: 'pointer',
};

const secondaryBtn = {
  flex: 1,
  background: COLORS.skyBlue + '33',
  color: COLORS.deepSpace,
  border: 'none',
  borderRadius: 12,
  padding: '12px 16px',
  fontSize: 15,
  fontWeight: 800,
  cursor: 'pointer',
};
