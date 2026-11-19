import { useSyncExternalStore } from 'react';
import { parseUnits } from 'viem';
import { DEMO_ADDRESS } from './config';

const gd = (n) => parseUnits(String(n), 18);

// G$ prices per item type (USD price × 8,500), mirroring setup-game.ts.
export const DEMO_GD_PRICES = { 1: gd(85), 2: gd(595), 3: gd(1275), 4: gd(2125), 5: gd(1700) };
export const DEMO_ENERGY_BY_ITEM = { 1: 1, 2: 10, 3: 25, 4: 50, 5: 5 };

function initialState() {
  return {
    name: 'DemoPlayer',
    energy: 3,
    stats: { best_score: 12400, last_score: 3200, games_played: 37, total_score: 98000, today_score: 5400 },
    balances: {
      4: gd(1500), // G$
      1: parseUnits('4.5', 6), // USDT
      2: 0n, // USDC
      3: parseUnits('1.25', 18), // USDm
    },
    gdApproved: false,
    pendingClaims: [
      {
        payout_id: 'demo-reward-gd',
        payout_type: 'daily_reward',
        action_id: '0x01',
        amount: gd(2125).toString(),
        payment_token: 4,
        signature: '0xdemo',
      },
      {
        payout_id: 'demo-reward-usdt',
        payout_type: 'daily_reward',
        action_id: '0x02',
        amount: parseUnits('0.42', 6).toString(),
        payment_token: 1,
        signature: '0xdemo',
      },
    ],
    quotes: {},
    checkins: [],
    walletPrompt: null,
  };
}

let state = initialState();
const listeners = new Set();

export function getDemoState() {
  return state;
}

export function updateDemoState(fn) {
  state = { ...state, ...fn(state) };
  listeners.forEach((l) => l());
}

export function resetDemoState() {
  state = initialState();
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDemoState() {
  return useSyncExternalStore(subscribe, getDemoState);
}

export function demoUserResponse() {
  return {
    user_id: 'demo-user',
    address: DEMO_ADDRESS.toLowerCase(),
    name: state.name,
    user_source: 'web',
    is_banned: false,
    created_at: new Date().toISOString(),
    stats: { ...state.stats, energy: state.energy },
    inventory: [],
    pending_claims: state.pendingClaims.filter((c) => c.payout_type !== 'conversion'),
    pending_conversions: state.pendingClaims.filter((c) => c.payout_type === 'conversion'),
    active_booster: null,
  };
}
