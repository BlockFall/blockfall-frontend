import { APPROVAL_AMOUNTS, MYSTERY_BOX_ITEM_TYPE, PAYMENT_TOKENS } from '../constants';
import { DEMO_ENERGY_BY_ITEM, DEMO_GD_PRICES, getDemoState, updateDemoState } from './store';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Shows the fake wallet confirmation sheet and resolves when the user taps
 * Confirm. Rejecting throws a wallet-style rejection (code 4001).
 */
export function requestDemoWallet(title, lines = []) {
  return new Promise((resolve, reject) => {
    updateDemoState(() => ({
      walletPrompt: {
        title,
        lines,
        confirm: () => {
          updateDemoState(() => ({ walletPrompt: null }));
          resolve();
        },
        reject: () => {
          updateDemoState(() => ({ walletPrompt: null }));
          const err = new Error('User rejected the request');
          err.code = 4001;
          reject(err);
        },
      },
    }));
  });
}

/** Simulated wallet confirm + block confirmation. */
async function demoTx(title, lines, onConfirming) {
  await requestDemoWallet(title, lines);
  onConfirming?.();
  await sleep(1200);
  return `0xdemo${Date.now().toString(16)}`;
}

function hasFeeBalance(balances) {
  return [1, 2, 3].some((id) => {
    const t = PAYMENT_TOKENS[id];
    return balances[id] >= 10n ** BigInt(t.decimals) / 100n;
  });
}

/** Mirrors usePlayGame.buyItem: G$ balance check, approve once, buy. */
export async function demoBuyItem(itemTypeId, { setTxStatus, setBalanceError, notEnoughGd, notEnoughFee }) {
  const price = DEMO_GD_PRICES[itemTypeId];
  const s = getDemoState();
  if (s.balances[4] < price) {
    setTxStatus(null);
    setBalanceError(notEnoughGd);
    return false;
  }
  if (!hasFeeBalance(s.balances)) {
    setTxStatus(null);
    setBalanceError(notEnoughFee);
    return false;
  }
  const gdPrice = Number(price / 10n ** 18n).toLocaleString('en-US');
  if (!s.gdApproved) {
    await demoTx('Approve G$', ['Allow BlockFall to spend your G$', `Spending limit: ${Number(APPROVAL_AMOUNTS[4]).toLocaleString('en-US')} G$`], () =>
      setTxStatus('confirming')
    );
    updateDemoState(() => ({ gdApproved: true }));
    setTxStatus('awaiting_wallet');
  }
  const isBox = itemTypeId === MYSTERY_BOX_ITEM_TYPE;
  await demoTx(
    isBox ? 'Buy mystery box' : 'Buy energy',
    [isBox ? '1 Mystery Box' : `${DEMO_ENERGY_BY_ITEM[itemTypeId]} energy`, `Pay ${gdPrice} G$`],
    () => setTxStatus('confirming')
  );
  updateDemoState((st) => ({
    energy: st.energy + (DEMO_ENERGY_BY_ITEM[itemTypeId] ?? 0),
    balances: { ...st.balances, 4: st.balances[4] - price },
    inventory: isBox
      ? [
          ...st.inventory,
          {
            item_id: `demo-box-bought-${Date.now()}`,
            item_type: MYSTERY_BOX_ITEM_TYPE,
            acquisition_type: 'buy_package',
            acquisition_date: new Date().toISOString(),
          },
        ]
      : st.inventory,
  }));
  return true;
}

/** Step 1 of a conversion: approve once, then buy the conversion pack. */
export async function demoDeposit(tokenId, freshQuote, setStep, packItemId) {
  const t = PAYMENT_TOKENS[tokenId];
  const first = await freshQuote();
  const human = (Number(BigInt(first.amount)) / 10 ** t.decimals).toLocaleString('en-US', {
    maximumFractionDigits: 6,
  });
  // G$ shares the energy-purchase approval flag.
  const approvedAlready = tokenId === 4 ? getDemoState().gdApproved : getDemoState().approved?.[tokenId];
  if (!approvedAlready) {
    setStep('approving');
    const limit = Number(APPROVAL_AMOUNTS[tokenId]).toLocaleString('en-US');
    await demoTx(`Approve ${t.symbol}`, ['Allow BlockFall to spend your ' + t.symbol, `Spending limit: ${limit} ${t.symbol}`]);
    updateDemoState((st) => (tokenId === 4 ? { gdApproved: true } : { approved: { ...st.approved, [tokenId]: true } }));
  }
  setStep('depositing');
  const quote = await freshQuote();
  await demoTx('Buy conversion pack', [`Pack #${packItemId}`, `Pay ${human} ${t.symbol}`], () =>
    setStep('confirming_deposit')
  );
  updateDemoState((st) => ({
    balances: { ...st.balances, [tokenId]: st.balances[tokenId] - BigInt(quote.amount) },
  }));
  return { hash: `0xdemo${Date.now().toString(16)}`, actionId: quote.action_id };
}

/** claim() for any payout (daily reward or conversion). */
export async function demoClaim(payout, onConfirming) {
  const t = PAYMENT_TOKENS[payout.payment_token];
  const human = (Number(BigInt(payout.amount)) / 10 ** t.decimals).toLocaleString('en-US', {
    maximumFractionDigits: 4,
  });
  const hash = await demoTx('Claim', [`Receive ${human} ${t.symbol}`], onConfirming);
  updateDemoState((st) => ({
    balances: { ...st.balances, [payout.payment_token]: st.balances[payout.payment_token] + BigInt(payout.amount) },
    pendingClaims: st.pendingClaims.filter((c) => c.payout_id !== payout.payout_id),
  }));
  return hash;
}
