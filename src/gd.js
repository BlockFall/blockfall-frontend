import { formatUnits } from 'viem';

// Formats a G$ amount (wei, bigint or string) for display, e.g. "12,345.5".
export function formatGd(wei, { maxDecimals = 2 } = {}) {
  if (wei == null) return '…';
  const n = Number(formatUnits(BigInt(wei), 18));
  return n.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

// Formats a token amount (smallest unit) with the given decimals.
export function formatToken(amount, decimals, { maxDecimals = 2 } = {}) {
  if (amount == null) return '…';
  const n = Number(formatUnits(BigInt(amount), decimals));
  return n.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

// Normalises a token amount to 18 decimals so balances can be compared.
export function to18(amount, decimals) {
  if (decimals === 18) return amount;
  if (decimals < 18) return amount * 10n ** BigInt(18 - decimals);
  return amount / 10n ** BigInt(decimals - 18);
}

// "1,234.5 G$" / "0.42 USDT" for any payout row ({ amount, payment_token }).
export function formatPayoutAmount(payout, tokens, { maxDecimals } = {}) {
  const token = tokens[payout.payment_token];
  if (!token) return `${payout.amount} ?`;
  const decimals = maxDecimals ?? (token.symbol === 'G$' ? 2 : 4);
  return `${formatToken(payout.amount, token.decimals, { maxDecimals: decimals })} ${token.symbol}`;
}

export function isUserRejection(err) {
  return (
    err?.name === 'UserRejectedRequestError' ||
    err?.cause?.name === 'UserRejectedRequestError' ||
    err?.code === 4001 ||
    err?.message?.toLowerCase().includes('rejected') ||
    err?.message?.toLowerCase().includes('denied by user')
  );
}
