import { useEffect, useMemo, useState } from 'react';
import { parseUnits } from 'viem';
import { COLORS } from '../game/constants';
import BackButton from '../components/BackButton';
import { GdIcon } from '../components/GdBadge';
import { PAYMENT_TOKENS, STABLE_TOKEN_IDS } from '../constants';
import { useTokenBalances } from '../hooks/useTokenBalances';
import { useConvert, useConvertConfig } from '../hooks/useConvert';
import { formatGd, formatToken, to18 } from '../gd';

const QUICK_AMOUNTS = ['0.5', '1', '2', '5'];

const STEP_1_STATES = ['requesting', 'approving', 'depositing', 'confirming_deposit', 'processing'];
const STEP_2_STATES = ['claiming', 'confirming_claim'];

const STEP_LABELS = {
  requesting: 'Preparing your conversion…',
  approving: 'Approve the stablecoin in your wallet',
  depositing: 'Confirm the deposit in your wallet',
  confirming_deposit: 'Waiting for the deposit to confirm…',
  processing: 'Preparing your G$…',
  claiming: 'Confirm the claim in your wallet',
  confirming_claim: 'Waiting for the claim to confirm…',
};

function gdForUsd(amountUsd, gdPerUsd) {
  try {
    if (!amountUsd) return null;
    return parseUnits(amountUsd, 18) * BigInt(gdPerUsd);
  } catch {
    return null;
  }
}

export default function ConvertScreen({ onGoHome, user, refreshUser, onShowGuide, onGoShop }) {
  const config = useConvertConfig();
  const { balances, gdBalance, refetch } = useTokenBalances();
  const { step, error, payout, deposit, claim, reset, clearError } = useConvert();
  const [tokenId, setTokenId] = useState(null);
  const [amount, setAmount] = useState('1');

  // Default to the stablecoin with the highest balance.
  useEffect(() => {
    if (tokenId != null) return;
    const loaded = STABLE_TOKEN_IDS.filter((id) => balances[id] != null);
    if (loaded.length < STABLE_TOKEN_IDS.length) return;
    let best = STABLE_TOKEN_IDS[0];
    for (const id of STABLE_TOKEN_IDS) {
      if (to18(balances[id], PAYMENT_TOKENS[id].decimals) > to18(balances[best], PAYMENT_TOKENS[best].decimals)) {
        best = id;
      }
    }
    setTokenId(best);
  }, [balances, tokenId]);

  const selectedId = tokenId ?? STABLE_TOKEN_IDS[0];
  const token = PAYMENT_TOKENS[selectedId];
  const gdOut = gdForUsd(amount, config.gd_per_usd);

  const amountError = useMemo(() => {
    const n = Number(amount);
    if (!amount || Number.isNaN(n)) return 'Enter an amount';
    if (!/^\d+(\.\d{1,6})?$/.test(amount)) return 'Use up to 6 decimals';
    if (n < Number(config.min_usd)) return `Minimum is $${config.min_usd}`;
    if (n > Number(config.max_usd)) return `Maximum is $${config.max_usd}`;
    return null;
  }, [amount, config]);

  const pendingConversions = (user?.pending_claims ?? []).filter(
    (c) => c.payout_type === 'conversion' && c.payout_id !== payout?.payout_id
  );

  const busy = STEP_1_STATES.includes(step) || STEP_2_STATES.includes(step);
  const activeStep = step === 'idle' ? 1 : STEP_1_STATES.includes(step) ? 1 : step === 'done' ? 3 : 2;

  async function handleDeposit() {
    if (busy || amountError) return;
    await deposit(selectedId, amount);
    refetch();
    refreshUser?.();
  }

  async function handleClaim(target) {
    const ok = await claim(target);
    refetch();
    refreshUser?.();
    return ok;
  }

  function handleMax() {
    const bal = balances[selectedId];
    if (bal == null) return;
    // leave ~$0.01 for the network fee
    const fee = parseUnits('0.01', token.decimals);
    const usable = bal > fee ? bal - fee : 0n;
    const max = parseUnits(config.max_usd, token.decimals);
    const value = usable > max ? max : usable;
    const n = Math.floor(Number(value) / 10 ** token.decimals * 100) / 100;
    setAmount(String(n));
    clearError();
  }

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
        <button
          onClick={onShowGuide}
          style={{
            marginLeft: 'auto',
            background: COLORS.skyBlue + '33',
            border: 'none',
            borderRadius: 999,
            padding: '8px 12px',
            fontSize: 12,
            fontWeight: 700,
            color: COLORS.deepSpace,
            cursor: 'pointer',
          }}
        >
          How it works
        </button>
      </div>

      <div style={{ padding: '16px 16px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Balance */}
        <div
          style={{
            background: `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.brightMarine})`,
            borderRadius: 18,
            padding: '16px 18px',
            color: 'white',
            boxShadow: `0 8px 24px ${COLORS.blueGreen}44`,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8, letterSpacing: 0.4 }}>YOUR G$ BALANCE</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
            <span style={{ fontSize: 30, fontWeight: 900 }}>{formatGd(gdBalance, { maxDecimals: 2 })}</span>
            <span style={{ fontSize: 16, fontWeight: 800, opacity: 0.85 }}>G$</span>
          </div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
            Rate: $1 = {Number(config.gd_per_usd).toLocaleString('en-US')} G$ · Energy is bought with G$
          </div>
        </div>

        {/* Steps */}
        <StepTracker active={activeStep} />

        {/* Unfinished conversions */}
        {pendingConversions.length > 0 && (
          <Card color={COLORS.amber}>
            <div style={{ fontSize: 14, fontWeight: 800, color: COLORS.deepSpace, marginBottom: 4 }}>
              Ready to claim
            </div>
            <div style={{ fontSize: 12, color: COLORS.deepSpace, opacity: 0.65, marginBottom: 10 }}>
              Your deposit is done. Finish step 2 to get your G$.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pendingConversions.map((c) => (
                <div key={c.payout_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <GdIcon size={22} />
                  <span style={{ flex: 1, fontSize: 16, fontWeight: 900, color: COLORS.deepSpace }}>
                    {formatGd(c.amount)} G$
                  </span>
                  <PrimaryButton small disabled={busy} onClick={() => handleClaim(c)}>
                    Claim
                  </PrimaryButton>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Step 2 ready / done */}
        {(step === 'claim_ready' || STEP_2_STATES.includes(step)) && payout && (
          <Card color={COLORS.blueGreen}>
            <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.blueGreen, letterSpacing: 0.3 }}>
              STEP 1 DONE ✓
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: COLORS.deepSpace, margin: '6px 0 2px' }}>
              Claim your {formatGd(payout.amount)} G$
            </div>
            <div style={{ fontSize: 12, color: COLORS.deepSpace, opacity: 0.65, marginBottom: 12 }}>
              One more wallet confirmation sends the G$ to your wallet.
            </div>
            <PrimaryButton disabled={busy} onClick={() => handleClaim(payout)}>
              {STEP_2_STATES.includes(step) ? STEP_LABELS[step] : 'Step 2 · Claim G$'}
            </PrimaryButton>
          </Card>
        )}

        {step === 'done' && payout && (
          <Card color="#16a34a">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 28 }}>🎉</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: COLORS.deepSpace }}>
                  {formatGd(payout.amount)} G$ added to your wallet
                </div>
                <div style={{ fontSize: 12, color: COLORS.deepSpace, opacity: 0.65 }}>
                  You can now buy energy in the shop.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <PrimaryButton onClick={onGoShop}>Go to shop</PrimaryButton>
              <SecondaryButton onClick={reset}>Convert more</SecondaryButton>
            </div>
          </Card>
        )}

        {/* Step 1 form */}
        {(step === 'idle' || STEP_1_STATES.includes(step)) && (
          <Card color={COLORS.brightMarine}>
            <Label>Pay with</Label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
              {STABLE_TOKEN_IDS.map((id) => {
                const t = PAYMENT_TOKENS[id];
                const selected = id === selectedId;
                return (
                  <button
                    key={id}
                    disabled={busy}
                    onClick={() => {
                      setTokenId(id);
                      clearError();
                    }}
                    style={{
                      border: `2px solid ${selected ? COLORS.brightMarine : '#e2e8f0'}`,
                      background: selected ? `${COLORS.brightMarine}12` : 'white',
                      borderRadius: 12,
                      padding: '8px 4px',
                      cursor: busy ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 2,
                      font: 'inherit',
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 800, color: COLORS.deepSpace }}>{t.symbol}</span>
                    <span style={{ fontSize: 11, color: COLORS.deepSpace, opacity: 0.6 }}>
                      {formatToken(balances[id], t.decimals)}
                    </span>
                  </button>
                );
              })}
            </div>

            <Label>Amount (USD)</Label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                border: `2px solid ${amountError && amount ? '#fca5a5' : '#e2e8f0'}`,
                borderRadius: 12,
                padding: '4px 6px 4px 12px',
                background: 'white',
              }}
            >
              <span style={{ fontSize: 18, fontWeight: 800, color: COLORS.deepSpace, opacity: 0.5 }}>$</span>
              <input
                inputMode="decimal"
                value={amount}
                disabled={busy}
                onChange={(e) => {
                  setAmount(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''));
                  clearError();
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 'none',
                  outline: 'none',
                  fontSize: 20,
                  fontWeight: 800,
                  color: COLORS.deepSpace,
                  padding: '8px 6px',
                  background: 'transparent',
                }}
              />
              <button
                onClick={handleMax}
                disabled={busy}
                style={{
                  background: COLORS.skyBlue + '33',
                  border: 'none',
                  borderRadius: 8,
                  padding: '6px 10px',
                  fontSize: 12,
                  fontWeight: 800,
                  color: COLORS.deepSpace,
                  cursor: 'pointer',
                }}
              >
                MAX
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              {QUICK_AMOUNTS.map((q) => (
                <button
                  key={q}
                  disabled={busy}
                  onClick={() => {
                    setAmount(q);
                    clearError();
                  }}
                  style={{
                    border: `1.5px solid ${amount === q ? COLORS.brightMarine : '#e2e8f0'}`,
                    background: amount === q ? `${COLORS.brightMarine}12` : 'white',
                    borderRadius: 999,
                    padding: '5px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                    color: COLORS.deepSpace,
                    cursor: 'pointer',
                  }}
                >
                  ${q}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 11, color: COLORS.deepSpace, opacity: 0.55, marginTop: 6 }}>
              Min ${config.min_usd} · Max ${config.max_usd} per conversion
            </div>

            {/* Preview */}
            <div
              style={{
                marginTop: 14,
                background: '#f1f8fc',
                borderRadius: 12,
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <GdIcon size={26} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.deepSpace, opacity: 0.6 }}>YOU GET</div>
                <div style={{ fontSize: 20, fontWeight: 900, color: COLORS.deepSpace }}>
                  {amountError ? '—' : `${formatGd(gdOut, { maxDecimals: 0 })} G$`}
                </div>
              </div>
            </div>

            {(error || (amountError && amount)) && (
              <div
                style={{
                  marginTop: 12,
                  background: '#fee2e2',
                  border: '1.5px solid #fca5a5',
                  borderRadius: 10,
                  padding: '8px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#991b1b',
                }}
              >
                {error || amountError}
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <PrimaryButton disabled={busy || !!amountError} onClick={handleDeposit}>
                {STEP_1_STATES.includes(step) ? STEP_LABELS[step] : `Step 1 · Deposit ${amountError ? '' : `$${amount} ${token.symbol}`}`}
              </PrimaryButton>
            </div>
            <div style={{ fontSize: 11, color: COLORS.deepSpace, opacity: 0.55, marginTop: 8, textAlign: 'center' }}>
              You will confirm 2 transactions: a deposit, then a claim.
            </div>
          </Card>
        )}

        {error && step === 'claim_ready' && (
          <div style={{ fontSize: 12, fontWeight: 600, color: '#991b1b', textAlign: 'center' }}>{error}</div>
        )}
      </div>
    </div>
  );
}

function StepTracker({ active }) {
  const steps = [
    { n: 1, title: 'Deposit', desc: 'Send stablecoin' },
    { n: 2, title: 'Claim', desc: 'Receive G$' },
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      {steps.map((s, i) => {
        const done = active > s.n;
        const current = active === s.n;
        const color = done ? '#16a34a' : current ? COLORS.brightMarine : '#94a3b8';
        return (
          <div key={s.n} style={{ display: 'contents' }}>
            <div
              style={{
                flex: 1,
                background: 'white',
                borderRadius: 14,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                border: `2px solid ${current ? color + '55' : 'transparent'}`,
                boxShadow: '0 2px 10px rgba(2,48,71,0.06)',
              }}
            >
              <span
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  background: color,
                  color: 'white',
                  fontSize: 13,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {done ? '✓' : s.n}
              </span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.deepSpace }}>{s.title}</div>
                <div style={{ fontSize: 11, color: COLORS.deepSpace, opacity: 0.55 }}>{s.desc}</div>
              </div>
            </div>
            {i === 0 && <span style={{ color: '#94a3b8', fontWeight: 900 }}>→</span>}
          </div>
        );
      })}
    </div>
  );
}

function Card({ color, children }) {
  return (
    <div
      style={{
        background: 'white',
        borderRadius: 18,
        padding: '16px 16px',
        boxShadow: '0 4px 16px rgba(2,48,71,0.07)',
        border: `2px solid ${color}22`,
      }}
    >
      {children}
    </div>
  );
}

function Label({ children }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 800, color: COLORS.deepSpace, opacity: 0.6, marginBottom: 6, letterSpacing: 0.3 }}>
      {children}
    </div>
  );
}

function PrimaryButton({ children, onClick, disabled, small }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        width: small ? 'auto' : '100%',
        background: disabled ? '#cbd5e1' : `linear-gradient(135deg, ${COLORS.blueGreen}, ${COLORS.brightMarine})`,
        color: 'white',
        border: 'none',
        borderRadius: 12,
        padding: small ? '8px 16px' : '13px 16px',
        fontSize: small ? 13 : 15,
        fontWeight: 800,
        cursor: disabled ? 'not-allowed' : 'pointer',
        boxShadow: disabled ? 'none' : `0 4px 12px ${COLORS.blueGreen}44`,
      }}
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%',
        background: COLORS.skyBlue + '33',
        color: COLORS.deepSpace,
        border: 'none',
        borderRadius: 12,
        padding: '13px 16px',
        fontSize: 15,
        fontWeight: 800,
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  );
}
