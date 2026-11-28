import { useEffect, useMemo, useState } from 'react';
import { parseUnits } from 'viem';
import { COLORS } from '../game/constants';
import BackButton from '../components/BackButton';
import { GdIcon } from '../components/GdBadge';
import { CONVERSION_PACKS, GD_TOKEN_ID, PAYMENT_TOKENS, STABLE_TOKEN_IDS } from '../constants';
import { useTokenBalances } from '../hooks/useTokenBalances';
import { useConvert, useConvertConfig } from '../hooks/useConvert';
import { depositTypeFor, quoteConversion } from '../convert';
import { formatPayoutAmount, formatToken, to18 } from '../gd';

const STEP_1_STATES = ['requesting', 'approving', 'depositing', 'confirming_deposit', 'processing'];
const STEP_2_STATES = ['claiming', 'confirming_claim'];

const STEP_LABELS = {
  requesting: 'Preparing…',
  approving: 'Approve in your wallet',
  depositing: 'Confirm the deposit in your wallet',
  confirming_deposit: 'Waiting for confirmation…',
  processing: 'Preparing your claim…',
  claiming: 'Confirm the claim in your wallet',
  confirming_claim: 'Waiting for confirmation…',
};

const fmtNum = (n) => Number(n).toLocaleString('en-US');

// Pack selected by default for each direction.
const DEFAULT_PACK = { buy: 404, sell: 418 }; // $0.10, 10,000 G$

// Option text in the amount select: "0.10" for stablecoins, "10,000" for G$.
function packLabel(direction, pack) {
  return direction === 'buy' ? pack.amount : fmtNum(pack.amount);
}

// Whether `balance` (smallest unit, null = unknown) covers a pack in `tokenId`.
// Stablecoins keep ~$0.01 for the network fee.
function canAffordPack(pack, tokenId, balance) {
  if (balance == null) return true;
  const token = PAYMENT_TOKENS[tokenId];
  const fee = tokenId === GD_TOKEN_ID ? 0n : parseUnits('0.01', token.decimals);
  return balance >= parseUnits(pack.amount, token.decimals) + fee;
}

export default function ConvertScreen({ onGoHome, user, refreshUser, onShowGuide, onGoShop }) {
  const config = useConvertConfig();
  const { balances, refetch } = useTokenBalances();
  const { step, error, payout, depositSent, deposit, claim, reset, clearError } = useConvert();
  const [direction, setDirection] = useState('buy'); // 'buy' = stablecoin → G$, 'sell' = G$ → stablecoin
  const [stableId, setStableId] = useState(null);
  const [packId, setPackId] = useState(DEFAULT_PACK.buy);
  const [modal, setModal] = useState(null); // { title, fromText, toText, direction }

  // Default stablecoin: the one with the highest balance.
  useEffect(() => {
    if (stableId != null) return;
    if (STABLE_TOKEN_IDS.some((id) => balances[id] == null)) return;
    let best = STABLE_TOKEN_IDS[0];
    for (const id of STABLE_TOKEN_IDS) {
      if (to18(balances[id], PAYMENT_TOKENS[id].decimals) > to18(balances[best], PAYMENT_TOKENS[best].decimals)) {
        best = id;
      }
    }
    setStableId(best);
  }, [balances, stableId]);

  const sid = stableId ?? STABLE_TOKEN_IDS[0];
  const stable = PAYMENT_TOKENS[sid];
  const fromId = direction === 'buy' ? sid : GD_TOKEN_ID;
  const toId = direction === 'buy' ? GD_TOKEN_ID : sid;
  const from = PAYMENT_TOKENS[fromId];
  const to = PAYMENT_TOKENS[toId];

  // Conversions are paid by buying a fixed-price pack (MiniPay allows buy()).
  const packs = CONVERSION_PACKS[direction];
  const pack = packs.find((p) => p.itemId === packId) ?? packs[0];
  const amount = pack.amount;
  const canAfford = (p) => canAffordPack(p, fromId, balances[fromId]);

  const quote = /^\d+(\.\d{1,6})?$/.test(amount) ? quoteConversion(direction, sid, amount, config.rates) : null;

  const amountError = useMemo(() => {
    if (!quote) return 'Pick an amount';
    // No minimum, but both sides must be greater than 0.
    if (Number(amount) === 0 || quote.payout === 0n) return 'Amount is too small';
    if (quote.usd > Number(config.max_usd)) return `Maximum is $${config.max_usd}`;
    return null;
  }, [amount, quote, config]);

  const pendingConversions = (user?.pending_conversions ?? []).filter((c) => c.payout_id !== payout?.payout_id);
  const busy = STEP_1_STATES.includes(step) || STEP_2_STATES.includes(step);

  function switchDirection(next) {
    if (busy || next === direction) return;
    setDirection(next);
    setPackId(DEFAULT_PACK[next]);
    clearError();
  }

  async function handleConvert() {
    if (busy || amountError) return;
    setModal({
      direction,
      title: `Convert ${from.symbol} → ${to.symbol}`,
      fromText: `${fmtNum(amount)} ${from.symbol}`,
      toText: `${formatToken(quote.payout, to.decimals, { maxDecimals: direction === 'buy' ? 0 : 4 })} ${to.symbol}`,
    });
    await deposit(depositTypeFor(direction, sid), amount, pack.itemId);
    refetch();
    refreshUser?.();
  }

  async function handleClaim(target) {
    await claim(target);
    refetch();
    refreshUser?.();
  }

  function openPendingClaim(c) {
    setModal({
      direction: c.payment_token === GD_TOKEN_ID ? 'buy' : 'sell',
      title: 'Finish your conversion',
      fromText: null,
      toText: formatPayoutAmount(c, PAYMENT_TOKENS),
    });
    handleClaim(c);
  }

  function closeModal() {
    if (busy) return;
    setModal(null);
    reset();
  }

  const rateText =
    direction === 'buy'
      ? `1 ${stable.symbol} = ${fmtNum(config.rates.buy)} G$`
      : `${fmtNum(config.rates.sell)} G$ = 1 ${stable.symbol}`;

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
        <span style={{ fontSize: 18, fontWeight: 800, color: COLORS.deepSpace }}>Get G$</span>
        <button onClick={onShowGuide} style={pillBtn}>
          How it works
        </button>
      </div>

      <div style={{ padding: '16px 16px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Ready to claim */}
        {pendingConversions.length > 0 && (
          <div style={{ ...card, border: `2px solid ${COLORS.amber}55`, padding: '12px 14px' }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.deepSpace, marginBottom: 8 }}>
              Ready to claim
            </div>
            {pendingConversions.map((c) => (
              <div key={c.payout_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0' }}>
                <span style={{ flex: 1, fontSize: 15, fontWeight: 900, color: COLORS.deepSpace }}>
                  {formatPayoutAmount(c, PAYMENT_TOKENS)}
                </span>
                <button
                  disabled={busy}
                  onClick={() => openPendingClaim(c)}
                  style={{ ...primaryBtn, width: 'auto', padding: '7px 16px', fontSize: 13 }}
                >
                  Claim
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Swap card */}
        <div style={{ ...card, padding: 16 }}>
          {/* Direction */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              background: '#eef4f8',
              borderRadius: 12,
              padding: 4,
              marginBottom: 14,
            }}
          >
            {[
              ['buy', 'Buy G$'],
              ['sell', 'Sell G$'],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => switchDirection(key)}
                style={{
                  border: 'none',
                  borderRadius: 9,
                  padding: '9px 0',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: direction === key ? 'white' : 'transparent',
                  color: direction === key ? COLORS.deepSpace : '#64748b',
                  boxShadow: direction === key ? '0 1px 4px rgba(2,48,71,0.12)' : 'none',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* From: the amount is one of the fixed conversion packs */}
          <TokenBox
            label="From"
            tokenId={fromId}
            stableId={sid}
            onSelectStable={direction === 'buy' ? setStableId : null}
            balance={balances[fromId]}
          >
            <select
              aria-label={`Amount in ${from.symbol}`}
              value={pack.itemId}
              disabled={busy}
              onChange={(e) => {
                setPackId(Number(e.target.value));
                clearError();
              }}
              style={amountSelect}
            >
              {packs.map((p) => (
                <option key={p.itemId} value={p.itemId}>
                  {packLabel(direction, p)}
                </option>
              ))}
            </select>
          </TokenBox>

          {/* Flip */}
          <div style={{ display: 'flex', justifyContent: 'center', margin: '-6px 0', position: 'relative', zIndex: 1 }}>
            <button
              aria-label="Switch direction"
              onClick={() => switchDirection(direction === 'buy' ? 'sell' : 'buy')}
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                border: '3px solid white',
                background: COLORS.brightMarine,
                color: 'white',
                fontSize: 16,
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              ↓
            </button>
          </div>

          {/* To */}
          <TokenBox
            label="To"
            tokenId={toId}
            stableId={sid}
            onSelectStable={direction === 'sell' ? setStableId : null}
            balance={balances[toId]}
          >
            <span style={{ ...amountInput, color: amountError ? '#94a3b8' : COLORS.deepSpace }}>
              {amountError ? '—' : formatToken(quote.payout, to.decimals, { maxDecimals: direction === 'buy' ? 0 : 4 })}
            </span>
          </TokenBox>

          <div style={{ fontSize: 12, color: '#64748b', marginTop: 10 }}>Rate: {rateText}</div>

          {amountError ? (
            <div style={errorBox}>{amountError}</div>
          ) : (
            !canAfford(pack) && (
              <div style={errorBox}>
                Not enough {from.symbol} for this amount
                {fromId === GD_TOKEN_ID ? '' : ' (keep about $0.01 extra for the network fee)'}.
              </div>
            )
          )}

          <button
            onClick={handleConvert}
            disabled={busy || !!amountError || !canAfford(pack)}
            style={{ ...primaryBtn, marginTop: 14, ...(busy || amountError || !canAfford(pack) ? disabledBtn : {}) }}
          >
            Convert {from.symbol} → {to.symbol}
          </button>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 8, textAlign: 'center' }}>
            You will confirm 2 transactions: a deposit, then a claim.
          </div>
        </div>
      </div>

      {modal && (
        <ConvertModal
          modal={modal}
          step={step}
          error={error}
          payout={payout}
          depositSent={depositSent}
          busy={busy}
          onClaim={() => handleClaim(payout)}
          onClose={closeModal}
          onGoShop={() => {
            closeModal();
            onGoShop();
          }}
        />
      )}
    </div>
  );
}

function TokenBox({ label, tokenId, stableId, onSelectStable, balance, onMax, children }) {
  const token = PAYMENT_TOKENS[tokenId];
  const balanceText = `Balance: ${formatToken(balance, token.decimals, { maxDecimals: tokenId === GD_TOKEN_ID ? 0 : 2 })}`;
  return (
    <div style={{ background: '#f6f9fc', borderRadius: 14, padding: '10px 12px', border: '1.5px solid #e2e8f0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, minHeight: 24 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>{label}</span>
        {onMax ? (
          // Balance and MAX act as one control: tapping either fills in the maximum.
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              onClick={onMax}
              aria-label={`Use maximum ${token.symbol}`}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: 12,
                color: '#64748b',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {balanceText}
            </button>
            <button onClick={onMax} style={{ ...pillBtn, marginLeft: 0, padding: '3px 9px', fontSize: 11 }}>
              MAX
            </button>
          </span>
        ) : (
          <span style={{ fontSize: 12, color: '#64748b' }}>{balanceText}</span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>{children}</div>
        {onSelectStable ? (
          <div style={{ display: 'flex', gap: 4 }}>
            {STABLE_TOKEN_IDS.map((id) => (
              <button
                key={id}
                onClick={() => onSelectStable(id)}
                style={{
                  border: `1.5px solid ${id === stableId ? COLORS.brightMarine : '#e2e8f0'}`,
                  background: id === stableId ? `${COLORS.brightMarine}14` : 'white',
                  color: COLORS.deepSpace,
                  borderRadius: 8,
                  padding: '5px 7px',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {PAYMENT_TOKENS[id].symbol}
              </button>
            ))}
          </div>
        ) : (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 900, color: COLORS.deepSpace }}>
            {tokenId === GD_TOKEN_ID && <GdIcon size={20} />}
            {token.symbol}
          </span>
        )}
      </div>
    </div>
  );
}

function ConvertModal({ modal, step, error, payout, depositSent, busy, onClaim, onClose, onGoShop }) {
  const step1Done = depositSent || !(step === 'idle' || STEP_1_STATES.includes(step)) || (step === 'idle' && !!payout);
  const done = step === 'done';
  // Stopped with an error and nothing left to do here (deposit failed, or the
  // deposit went through but its claim will show up under "Ready to claim").
  const stopped = step === 'idle' && !payout && !!error;
  const failedBeforeDeposit = stopped && !depositSent;

  const rows = [
    {
      n: 1,
      title: 'Deposit',
      state: step1Done ? 'done' : STEP_1_STATES.includes(step) ? 'active' : failedBeforeDeposit ? 'error' : 'pending',
      detail: STEP_1_STATES.includes(step) ? STEP_LABELS[step] : modal.fromText ? `Send ${modal.fromText}` : 'Done',
    },
    {
      n: 2,
      title: 'Claim',
      state: done ? 'done' : STEP_2_STATES.includes(step) ? 'active' : step === 'claim_ready' ? 'ready' : 'pending',
      detail: STEP_2_STATES.includes(step)
        ? STEP_LABELS[step]
        : `Receive ${payout ? formatPayoutAmount(payout, PAYMENT_TOKENS) : modal.toText}`,
    },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 950,
        background: 'rgba(2,48,71,0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={modal.title}
        style={{
          background: 'white',
          borderRadius: 22,
          width: '100%',
          maxWidth: 360,
          padding: '20px 20px 18px',
          boxShadow: '0 24px 64px rgba(2,48,71,0.25)',
          position: 'relative',
        }}
      >
        {!busy && (
          <button onClick={onClose} aria-label="Close" style={closeBtn}>
            ×
          </button>
        )}
        <div style={{ fontSize: 18, fontWeight: 900, color: COLORS.deepSpace, paddingRight: 36 }}>{modal.title}</div>
        {modal.fromText && (
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
            {modal.fromText} → {modal.toText}
          </div>
        )}

        {done ? (
          <div style={{ textAlign: 'center', padding: '18px 0 6px' }}>
            <div style={{ fontSize: 44 }}>🎉</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: COLORS.deepSpace, marginTop: 6 }}>
              {payout ? formatPayoutAmount(payout, PAYMENT_TOKENS) : modal.toText} added to your wallet
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              {modal.direction === 'buy' && (
                <button onClick={onGoShop} style={primaryBtn}>
                  Go to shop
                </button>
              )}
              <button onClick={onClose} style={modal.direction === 'buy' ? secondaryBtn : primaryBtn}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
              {rows.map((r) => (
                <StepRow key={r.n} row={r} />
              ))}
            </div>

            {error && <div style={errorBox}>{error}</div>}

            {step === 'claim_ready' && (
              <button onClick={onClaim} style={{ ...primaryBtn, marginTop: 14 }}>
                Claim {payout ? formatPayoutAmount(payout, PAYMENT_TOKENS) : ''}
              </button>
            )}
            {stopped && (
              <button onClick={onClose} style={{ ...secondaryBtn, marginTop: 14 }}>
                Close
              </button>
            )}
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 10, textAlign: 'center' }}>
              {step === 'claim_ready'
                ? 'If you close this, your tokens stay under "Ready to claim".'
                : 'You will confirm 2 transactions: a deposit, then a claim.'}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function StepRow({ row }) {
  const colors = {
    done: '#16a34a',
    active: COLORS.brightMarine,
    ready: COLORS.brightMarine,
    error: '#dc2626',
    pending: '#94a3b8',
  };
  const color = colors[row.state];
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px',
        borderRadius: 12,
        background: row.state === 'active' || row.state === 'ready' ? `${COLORS.brightMarine}0f` : '#f8fafc',
        border: `1.5px solid ${row.state === 'active' || row.state === 'ready' ? `${COLORS.brightMarine}44` : 'transparent'}`,
      }}
    >
      <span
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: row.state === 'active' ? 'white' : color,
          border: row.state === 'active' ? `3px solid ${color}33` : 'none',
          borderTopColor: row.state === 'active' ? color : undefined,
          color: 'white',
          fontSize: 13,
          fontWeight: 900,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxSizing: 'border-box',
          animation: row.state === 'active' ? 'cvSpin 0.9s linear infinite' : 'none',
        }}
      >
        {row.state === 'done' ? '✓' : row.state === 'error' ? '!' : row.state === 'active' ? '' : row.n}
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: COLORS.deepSpace }}>
          Step {row.n} · {row.title}
        </div>
        <div style={{ fontSize: 12, color: '#64748b' }}>{row.detail}</div>
      </div>
      <style>{`@keyframes cvSpin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

const card = {
  background: 'white',
  borderRadius: 18,
  boxShadow: '0 4px 16px rgba(2,48,71,0.07)',
};

// Native select styled like the amount text, with a chevron.
const amountSelect = {
  flex: 1,
  minWidth: 0,
  maxWidth: 160,
  appearance: 'none',
  WebkitAppearance: 'none',
  border: '1.5px solid #e2e8f0',
  borderRadius: 10,
  background: `white url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23023047' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 10px center`,
  fontSize: 20,
  fontWeight: 900,
  color: COLORS.deepSpace,
  padding: '4px 30px 4px 10px',
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const amountInput = {
  flex: 1,
  minWidth: 0,
  border: 'none',
  outline: 'none',
  background: 'transparent',
  fontSize: 22,
  fontWeight: 900,
  color: COLORS.deepSpace,
  padding: '2px 0',
  fontFamily: 'inherit',
};

const pillBtn = {
  marginLeft: 'auto',
  background: COLORS.skyBlue + '33',
  border: 'none',
  borderRadius: 999,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 800,
  color: COLORS.deepSpace,
  cursor: 'pointer',
};

const primaryBtn = {
  width: '100%',
  background: `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.brightMarine})`,
  color: 'white',
  border: 'none',
  borderRadius: 12,
  padding: '13px 16px',
  fontSize: 15,
  fontWeight: 800,
  cursor: 'pointer',
  boxShadow: `0 4px 12px ${COLORS.blueGreen}44`,
};

const disabledBtn = { background: '#cbd5e1', boxShadow: 'none', cursor: 'not-allowed' };

const secondaryBtn = {
  width: '100%',
  background: COLORS.skyBlue + '33',
  color: COLORS.deepSpace,
  border: 'none',
  borderRadius: 12,
  padding: '13px 16px',
  fontSize: 15,
  fontWeight: 800,
  cursor: 'pointer',
};

const closeBtn = {
  position: 'absolute',
  top: 14,
  right: 14,
  width: 32,
  height: 32,
  borderRadius: 10,
  border: 'none',
  background: COLORS.skyBlue + '33',
  color: COLORS.deepSpace,
  fontSize: 18,
  fontWeight: 700,
  cursor: 'pointer',
};

const errorBox = {
  marginTop: 12,
  background: '#fee2e2',
  border: '1.5px solid #fca5a5',
  borderRadius: 10,
  padding: '8px 12px',
  fontSize: 12,
  fontWeight: 600,
  color: '#991b1b',
};
