import { parseUnits } from 'viem';
import { DEFAULT_CONVERT_CONFIG, PAYMENT_TOKENS } from '../constants';
import { parseDepositType, quoteConversion } from '../convert';
import { DEMO_ADDRESS, DEMO_REWARD_TOKEN_ID } from './config';
import {
  DEMO_ENERGY_BY_ITEM,
  DEMO_GD_PRIZE_BY_ITEM,
  DEMO_MYSTERY_BOX_PRIZES,
  demoUserResponse,
  getDemoState,
  updateDemoState,
} from './store';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function respond(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

const todayISO = () => new Date().toISOString().slice(0, 10);

const LEADERBOARD_NAMES = ['TetraQueen', 'LineBreaker', 'StackMaster', 'BlockBoss', 'DropZone', 'GridHero', 'FallGuy'];
const REWARD_PERCENT = [17, 12, 8, 5.227, 5.002, 4.777, 4.552];

function leaderboard() {
  const me = { user_id: 'demo-user', name: getDemoState().name, address: DEMO_ADDRESS.toLowerCase() };
  const build = (scores, withRewards) =>
    scores.map((score, i) => ({
      ...(i === 3 ? me : { user_id: `demo-${i}`, name: LEADERBOARD_NAMES[i], address: '0x0' }),
      total_score: score,
      rank: i + 1,
      // Pool of $0.50 → 4,250 G$ or 0.5 USDT
      ...(withRewards
        ? {
            reward:
              DEMO_REWARD_TOKEN_ID === 4
                ? String(Math.round(42.5 * REWARD_PERCENT[i]))
                : (0.005 * REWARD_PERCENT[i]).toFixed(3),
            reward_token: DEMO_REWARD_TOKEN_ID,
          }
        : {}),
    }));
  const today = build([48200, 36100, 30050, getDemoState().stats.today_score, 4100, 2600, 900], false);
  const yesterday = build([61200, 52300, 40800, 32100, 21000, 15400, 9800], true);
  return {
    today: { top: today, my_rank: today[3] },
    yesterday: { top: yesterday, my_rank: yesterday[3] },
  };
}

async function handle(path, method, args = {}) {
  await sleep(200);
  const body = args.json ?? {};

  switch (`${method} ${path}`) {
    case 'GET user':
      return respond(200, demoUserResponse());
    case 'POST user/rename':
      updateDemoState(() => ({ name: body.name }));
      return respond(200, { name: body.name });
    case 'GET checkuser':
      return respond(200, { registered: true });
    case 'GET auth/checkname':
      return respond(200, { available: true });

    case 'POST game/start': {
      if (getDemoState().energy <= 0) return respond(400, { error: 'Not enough energy' });
      updateDemoState((s) => ({
        energy: s.energy - 1,
        stats: { ...s.stats, games_played: s.stats.games_played + 1 },
      }));
      return respond(200, { game_play_id: `demo-${Date.now()}` });
    }
    case 'POST game/end': {
      const score = Number(body.score) || 0;
      updateDemoState((s) => ({
        stats: {
          ...s.stats,
          last_score: score,
          best_score: Math.max(s.stats.best_score, score),
          today_score: s.stats.today_score + score,
          total_score: s.stats.total_score + score,
        },
      }));
      return respond(200, { ok: true });
    }
    case 'POST game/event':
    case 'POST purchase/submit':
    case 'POST user_claims/submit':
      return respond(200, { ok: true });

    case 'GET checkin':
      return respond(200, { days: getDemoState().checkins.map((date) => ({ date, checked_in: true })) });
    case 'POST checkin': {
      if (getDemoState().checkins.includes(todayISO())) return respond(409, { error: 'Already checked in' });
      updateDemoState((s) => ({ checkins: [...s.checkins, todayISO()], energy: s.energy + 1 }));
      return respond(200, { energy_granted: 1 });
    }

    case 'POST mystery-box/open': {
      const s = getDemoState();
      if (!s.inventory.some((i) => i.item_id === body.item_id)) {
        return respond(404, { error: 'Mystery box not found or already opened' });
      }
      const prize = DEMO_MYSTERY_BOX_PRIZES[s.boxesOpened % DEMO_MYSTERY_BOX_PRIZES.length];
      const energy = DEMO_ENERGY_BY_ITEM[prize] ?? null;
      const gd = DEMO_GD_PRIZE_BY_ITEM[prize];
      const gdPayout = gd
        ? {
            payout_id: `demo-mbox-${body.item_id}`,
            payout_type: 'mystery_box',
            action_id: `0x${Date.now().toString(16)}`,
            amount: parseUnits(gd, 18).toString(),
            payment_token: 4,
            signature: '0xdemo',
          }
        : null;
      updateDemoState((st) => ({
        boxesOpened: st.boxesOpened + 1,
        inventory: st.inventory.filter((i) => i.item_id !== body.item_id),
        energy: st.energy + (energy ?? 0),
        pendingClaims: gdPayout ? [...st.pendingClaims, gdPayout] : st.pendingClaims,
      }));
      return respond(200, {
        prize_item_type: prize,
        prize_user_item_id: null,
        energy_granted: energy,
        gd_payout: gdPayout,
      });
    }

    case 'GET leaderboard':
      return respond(200, leaderboard());

    case 'GET convert/config':
      return respond(200, {
        ...DEFAULT_CONVERT_CONFIG,
        reward_token: { id: DEMO_REWARD_TOKEN_ID, ...PAYMENT_TOKENS[DEMO_REWARD_TOKEN_ID] },
      });
    case 'POST convert/request': {
      const { max_usd, rates } = DEFAULT_CONVERT_CONFIG;
      let parsed;
      try {
        parsed = parseDepositType(String(body.deposit_type));
      } catch {
        parsed = null;
      }
      if (!parsed || !PAYMENT_TOKENS[parsed.fromId] || !PAYMENT_TOKENS[parsed.toId]) {
        return respond(400, { error: 'Unsupported conversion' });
      }
      const stableId = parsed.direction === 'buy' ? parsed.fromId : parsed.toId;
      const q = quoteConversion(parsed.direction, stableId, String(body.amount), rates);
      if (!q || Number(body.amount) === 0 || q.payout === 0n) {
        return respond(400, { error: 'Amount is too small' });
      }
      if (q.usd > Number(max_usd)) {
        return respond(400, { error: `Maximum is $${max_usd} per conversion` });
      }
      const from = PAYMENT_TOKENS[parsed.fromId];
      const actionId = `0x${Date.now().toString(16)}`;
      const quote = {
        action_id: actionId,
        deposit_type: body.deposit_type,
        payment_token: parsed.fromId,
        payout_token: parsed.toId,
        token_address: from.address,
        amount: parseUnits(String(body.amount), from.decimals).toString(),
        quoted_payout_amount: q.payout.toString(),
        signature: '0xdemo',
        expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
      };
      updateDemoState((st) => ({ quotes: { ...st.quotes, [actionId]: quote } }));
      return respond(200, quote);
    }
    case 'POST convert/submit': {
      const actionId = String(body.tx_hash).replace('demo-deposit:', '');
      const quote = getDemoState().quotes[actionId];
      if (!quote) return respond(404, { error: 'Conversion request not found' });
      const payout = {
        payout_id: `demo-conv-${actionId}`,
        payout_type: 'conversion',
        action_id: `${actionId}c`,
        amount: quote.quoted_payout_amount,
        payment_token: quote.payout_token,
        signature: '0xdemo',
        claimed: false,
      };
      updateDemoState((s) => ({
        pendingClaims: s.pendingClaims.some((c) => c.payout_id === payout.payout_id)
          ? s.pendingClaims
          : [...s.pendingClaims, payout],
      }));
      return respond(200, { payout });
    }

    default:
      return respond(404, { error: 'Not available in demo mode' });
  }
}

// Mimics the hono/client proxy: demoApi.user.rename.$post({ json }) etc.
function node(segments) {
  return new Proxy(
    {},
    {
      get(_, prop) {
        if (prop === 'then' || typeof prop === 'symbol') return undefined;
        if (prop === '$get') return (args) => handle(segments.join('/'), 'GET', args);
        if (prop === '$post') return (args) => handle(segments.join('/'), 'POST', args);
        return node([...segments, prop]);
      },
    }
  );
}

export const demoApi = node([]);
