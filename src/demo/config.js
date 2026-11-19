// Demo mode: a frontend-only sandbox with a fake signed-in wallet, simulated
// balances and simulated transactions. Nothing touches the backend or chain.
// Enable with VITE_DEMO_MODE=true (npm run dev:demo) or, in dev, ?demo=1.
function readDemoFlag() {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

export const DEMO_MODE = readDemoFlag();

// Reward token in demo mode: USDT like production today; ?reward=gd previews
// the state after the backend switches DAILY_PAYOUT_TOKEN_ID to G$.
export const DEMO_REWARD_TOKEN_ID =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('reward') === 'gd' ? 4 : 1;

export const DEMO_ADDRESS = '0xDe30000000000000000000000000000000000001';
