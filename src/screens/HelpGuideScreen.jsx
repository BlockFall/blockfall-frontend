import { COLORS } from '../game/constants';
import BackButton from '../components/BackButton';
import { DEFAULT_CONVERT_CONFIG } from '../constants';

const TELEGRAM_SUPPORT_URL = 'https://t.me/blockfall_support_bot';

function TelegramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

function getSections(rewardSymbol, rates) {
  const fmt = (n) => Number(n).toLocaleString('en-US');
  return [
  {
    icon: '🧩',
    title: 'What is BlockFall?',
    color: COLORS.blueGreen,
    content:
      'BlockFall is a classic block-stacking game. Shaped blocks fall from the top of the board. Stack them to fill complete horizontal lines and they vanish, earning you points. The board fills up fast — how long can you last?',
  },
  {
    icon: '🎮',
    title: 'How to Play',
    color: COLORS.orange,
    items: [
      { icon: '↔️', text: 'Drag left or right to move the falling piece' },
      { icon: '👆', text: 'Tap to rotate the piece' },
      { icon: '⬇️', text: 'Swipe down hard to instantly drop the piece' },
      { icon: '⏸️', text: 'Tap the pause button to pause the game' },
    ],
  },
  {
    icon: '🏅',
    title: 'Scoring & Points',
    color: COLORS.amber,
    items: [
      { icon: '1️⃣', text: '1 line cleared → 100 pts' },
      { icon: '2️⃣', text: '2 lines at once → 250 pts' },
      { icon: '3️⃣', text: '3 lines at once → 500 pts' },
      { icon: '4️⃣', text: '4 lines at once → 800 pts' },
      { icon: '⚡', text: 'Higher levels multiply your score up to 10×' },
    ],
  },
  {
    icon: '🪙',
    title: 'G$ (GoodDollar)',
    color: COLORS.blueGreen,
    content:
      `BlockFall uses G$ (GoodDollar), a token on Celo. You spend G$ to buy energy in the Shop, and daily rewards are paid in ${rewardSymbol}. Your G$ balance is shown on the home screen — tap it to get more.`,
    items: [
      { icon: '⚡', text: 'Each game uses 1 energy. Buy energy packs with G$ in the Shop.' },
      { icon: '🎁', text: 'Daily check-ins still give you free energy.' },
      { icon: '⛽', text: 'Network fees are paid in stablecoin, so keep about $0.01 in your wallet.' },
    ],
  },
  {
    icon: '🔄',
    title: 'Converting G$ and Stablecoins',
    color: COLORS.brightMarine,
    items: [
      { icon: '🔁', text: 'Open Get G$ and choose Buy G$ (USDT, USDC or USDm → G$) or Sell G$ (G$ → stablecoin). Amounts from $0.10 to $20.' },
      { icon: '💱', text: `Buy: $1 = ${fmt(rates.buy)} G$ · Sell: ${fmt(rates.sell)} G$ = $1.` },
      { icon: '📤', text: 'Step 1 · Deposit: confirm the transaction that sends the token you convert.' },
      { icon: '📥', text: 'Step 2 · Claim: confirm a second transaction to receive the other token.' },
      { icon: '⏳', text: 'If you leave after step 1, your tokens wait under "Ready to claim" on the Get G$ and Profile pages.' },
    ],
  },
  {
    icon: '💰',
    title: 'Daily Rewards',
    color: COLORS.brightMarine,
    content:
      `Every day, the top 25 players on the leaderboard share a portion of the protocol's revenue, paid in ${rewardSymbol}. Rankings reset every day at midnight UTC (00:00) — so every day is a fresh shot at the top. You can claim your rewards on the profile page. The more you play, the more points you earn, and the bigger your share of the prize pool.`,
    highlight: `Top 25 players · Paid in ${rewardSymbol} · Resets every day at 00:00 UTC`,
  },
];
}

export default function HelpGuideScreen({ onGoHome, onShowGdIntro, rewardSymbol = 'G$', rates = DEFAULT_CONVERT_CONFIG.rates }) {
  const sections = getSections(rewardSymbol, rates);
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
        <span style={{ fontSize: 18, fontWeight: 800, color: COLORS.deepSpace }}>Help Guide</span>
        <a
          href={TELEGRAM_SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 12px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, #229ED9, #1b86b8)',
            color: 'white',
            fontSize: 13,
            fontWeight: 700,
            textDecoration: 'none',
            boxShadow: '0 2px 6px rgba(34,158,217,0.35)',
          }}
        >
          <TelegramIcon />
          Support
        </a>
      </div>

      <div style={{ padding: '16px 16px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {onShowGdIntro && (
          <button
            onClick={onShowGdIntro}
            style={{
              background: `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.brightMarine})`,
              color: 'white',
              border: 'none',
              borderRadius: 18,
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: `0 6px 18px ${COLORS.blueGreen}44`,
            }}
          >
            <span style={{ fontSize: 26 }}>✨</span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 800 }}>What's new: G$ payments</span>
              <span style={{ display: 'block', fontSize: 12, opacity: 0.85 }}>See the quick guide again</span>
            </span>
            <span style={{ fontSize: 18, fontWeight: 900 }}>›</span>
          </button>
        )}
        {sections.map(section => (
          <SectionCard key={section.title} section={section} />
        ))}
      </div>
    </div>
  );
}

function SectionCard({ section }) {
  return (
    <div
      style={{
        background: 'white',
        borderRadius: 18,
        overflow: 'hidden',
        boxShadow: '0 4px 16px rgba(2,48,71,0.07)',
        border: `2px solid ${section.color}22`,
      }}
    >
      <div
        style={{
          background: `linear-gradient(135deg, ${section.color}22, ${section.color}0a)`,
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          borderBottom: `1.5px solid ${section.color}22`,
        }}
      >
        <span style={{ fontSize: 24 }}>{section.icon}</span>
        <span style={{ fontSize: 15, fontWeight: 800, color: COLORS.deepSpace }}>{section.title}</span>
      </div>

      <div style={{ padding: '14px 18px' }}>
        {section.content && (
          <p style={{ fontSize: 13, color: COLORS.deepSpace, lineHeight: 1.65, margin: 0, opacity: 0.75 }}>
            {section.content}
          </p>
        )}

        {section.items && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {section.items.map((item, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <span style={{ fontSize: 18, flexShrink: 0, lineHeight: 1.3 }}>{item.icon}</span>
                <span style={{ fontSize: 13, color: COLORS.deepSpace, opacity: 0.75, lineHeight: 1.5 }}>
                  {item.text}
                </span>
              </div>
            ))}
          </div>
        )}

        {section.highlight && (
          <div
            style={{
              marginTop: 12,
              background: `${section.color}18`,
              border: `1.5px solid ${section.color}44`,
              borderRadius: 10,
              padding: '8px 12px',
              fontSize: 12,
              fontWeight: 700,
              color: section.color,
              letterSpacing: 0.3,
              textAlign: 'center',
            }}
          >
            {section.highlight}
          </div>
        )}
      </div>
    </div>
  );
}
