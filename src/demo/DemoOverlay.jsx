import { COLORS } from '../game/constants';
import { resetDemoState, useDemoState } from './store';
import { DEMO_ADDRESS } from './config';

const INTRO_KEY = 'blockfall_gd_intro_seen_v1';

/** "Demo mode" pill plus the fake wallet confirmation sheet. */
export default function DemoOverlay({ onReset }) {
  const { walletPrompt } = useDemoState();

  function reset() {
    try {
      localStorage.setItem(INTRO_KEY, '0');
    } catch {
      /* ignore */
    }
    resetDemoState();
    onReset?.();
  }

  return (
    <>
      <div
        style={{
          display: walletPrompt ? 'none' : 'flex',
          position: 'fixed',
          bottom: 40,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1050,
          alignItems: 'center',
          gap: 8,
          background: '#111827e6',
          color: 'white',
          borderRadius: 999,
          padding: '6px 6px 6px 12px',
          fontSize: 11,
          fontWeight: 700,
          boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#f59e0b' }} />
        DEMO MODE · nothing is real
        <button
          onClick={reset}
          style={{
            background: 'rgba(255,255,255,0.15)',
            color: 'white',
            border: 'none',
            borderRadius: 999,
            padding: '4px 10px',
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
      </div>

      {walletPrompt && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1100,
            background: 'rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <div
            role="dialog"
            aria-label="Demo wallet"
            style={{
              width: '100%',
              maxWidth: 420,
              background: 'white',
              borderRadius: '20px 20px 0 0',
              padding: '18px 20px 24px',
              boxShadow: '0 -8px 32px rgba(0,0,0,0.2)',
              animation: 'demoSheet 0.2s ease',
            }}
          >
            <div style={{ width: 40, height: 4, borderRadius: 2, background: '#e5e7eb', margin: '0 auto 14px' }} />
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: 0.5 }}>
              DEMO WALLET · {DEMO_ADDRESS.slice(0, 6)}…{DEMO_ADDRESS.slice(-4)}
            </div>
            <div style={{ fontSize: 20, fontWeight: 900, color: COLORS.deepSpace, margin: '6px 0 10px' }}>
              {walletPrompt.title}
            </div>
            <div style={{ background: '#f3f4f6', borderRadius: 12, padding: '10px 12px', marginBottom: 16 }}>
              {walletPrompt.lines.map((l) => (
                <div key={l} style={{ fontSize: 14, color: '#374151', padding: '2px 0' }}>
                  {l}
                </div>
              ))}
              <div style={{ fontSize: 12, color: '#6b7280', paddingTop: 6 }}>Network fee: ~$0.001 (simulated)</div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={walletPrompt.reject} style={{ ...btn, background: '#f3f4f6', color: '#111827' }}>
                Reject
              </button>
              <button onClick={walletPrompt.confirm} style={{ ...btn, background: '#16a34a', color: 'white' }}>
                Confirm
              </button>
            </div>
          </div>
          <style>{`@keyframes demoSheet { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }`}</style>
        </div>
      )}
    </>
  );
}

const btn = {
  flex: 1,
  border: 'none',
  borderRadius: 12,
  padding: '13px 16px',
  fontSize: 15,
  fontWeight: 800,
  cursor: 'pointer',
};
