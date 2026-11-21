import { parseUnits } from 'viem';
import { GD_TOKEN_ID, PAYMENT_TOKENS } from './constants';

// Conversion helpers shared by the Get G$ screen, the convert hook and demo
// mode. The math mirrors quoteConversion() in the backend's utils/pricing.ts.

// direction: 'buy' (stablecoin → G$) | 'sell' (G$ → stablecoin)
export function depositTypeFor(direction, stableId) {
  const sym = PAYMENT_TOKENS[stableId].symbol.toLowerCase();
  return direction === 'buy' ? `${sym}_to_gd` : `gd_to_${sym}`;
}

export function parseDepositType(depositType) {
  const [from, , to] = depositType.split('_');
  const find = (sym) =>
    Number(Object.keys(PAYMENT_TOKENS).find((id) => PAYMENT_TOKENS[id].symbol.toLowerCase().replace('$', '') === sym));
  const fromId = from === 'gd' ? GD_TOKEN_ID : find(from);
  const toId = to === 'gd' ? GD_TOKEN_ID : find(to);
  return { fromId, toId, direction: toId === GD_TOKEN_ID ? 'buy' : 'sell' };
}

/**
 * Quotes `amount` (human-readable, in the "from" token).
 * Returns { payout: bigint (smallest unit of the "to" token), usd: number } or null.
 */
export function quoteConversion(direction, stableId, amount, rates) {
  let fromWei;
  const stable = PAYMENT_TOKENS[stableId];
  try {
    fromWei = parseUnits(amount, direction === 'buy' ? stable.decimals : 18);
  } catch {
    return null;
  }
  const scale = 10n ** BigInt(18 - stable.decimals);
  if (direction === 'buy') {
    return {
      payout: fromWei * scale * BigInt(rates.buy),
      usd: Number(fromWei) / 10 ** stable.decimals,
    };
  }
  const payout = fromWei / (scale * BigInt(rates.sell));
  return { payout, usd: Number(payout) / 10 ** stable.decimals };
}
