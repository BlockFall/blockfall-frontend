// Demo mode: a frontend-only sandbox with a fake signed-in wallet, simulated
// balances and simulated transactions. Nothing touches the backend or chain.
// Enable with VITE_DEMO_MODE=true (npm run dev:demo) or, in dev, ?demo=1.
function readDemoFlag() {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

export const DEMO_MODE = readDemoFlag();

// Reward token in demo mode: G$ like production; ?reward=usdt previews the old
// USDT rewards setup (DAILY_PAYOUT_TOKEN_ID = 1 in the backend).
export const DEMO_REWARD_TOKEN_ID =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('reward') === 'usdt' ? 1 : 4;

export const DEMO_ADDRESS = '0xDe30000000000000000000000000000000000001';
