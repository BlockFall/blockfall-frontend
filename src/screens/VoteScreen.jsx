import { useEffect, useState } from 'react';
import { COLORS } from '../game/constants';
import BackButton from '../components/BackButton';
import { useGoodBuildersVote } from '../hooks/useGoodBuildersVote';
import { GOODBUILDERS_COUNCIL_URL } from '../constants';

// After GoodID redirects back, the whitelist can take a moment to land on-chain.
const VERIFY_POLL_MS = 5000;
const VERIFY_POLL_TRIES = 12;

// Inside MiniPay the wallet only exists in this webview, so Flow State has to
// open here too; elsewhere a new tab keeps the game open.
function openCouncilPage() {
  if (window.ethereum?.isMiniPay) {
    window.location.href = GOODBUILDERS_COUNCIL_URL;
  } else {
    window.open(GOODBUILDERS_COUNCIL_URL, '_blank', 'noopener');
  }
}

export default function VoteScreen({ onGoHome, address, fvReturn }) {
  const { status, loadError, action, actionError, refresh, startFaceVerification, voteForUbeGames } =
    useGoodBuildersVote(address);
  const [pollsLeft, setPollsLeft] = useState(fvReturn?.returned ? VERIFY_POLL_TRIES : 0);

  // Poll for the whitelist after returning from GoodID.
  const waitingForVerification = pollsLeft > 0 && status && !status.isVerified;
  useEffect(() => {
    if (!waitingForVerification) return;
    const t = setTimeout(() => {
      refresh();
      setPollsLeft((n) => n - 1);
    }, VERIFY_POLL_MS);
    return () => clearTimeout(t);
  }, [waitingForVerification, pollsLeft, refresh]);

  // Coming back from the Flow State tab: pick up the new voter status.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  const busy = action !== null;
  const verified = !!status?.isVerified;
  const voter = !!status?.isVoter;
  const voted = (status?.ourVotes ?? 0n) > 0n;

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
        <span style={{ fontSize: 18, fontWeight: 800, color: COLORS.deepSpace }}>Vote and Earn</span>
      </div>

      <div style={{ padding: '16px 16px 32px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Intro */}
        <div
          style={{
            background: `linear-gradient(135deg, ${COLORS.brightMarine}, ${COLORS.blueGreen})`,
            borderRadius: 18,
            padding: '18px 18px 16px',
            color: 'white',
            boxShadow: '0 8px 24px rgba(41,110,180,0.25)',
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 6 }}>Vote for UbeGames 🗳️</div>
          <div style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.92 }}>
            BlockFall is made by UbeGames, a GoodBuilders Season 5 project. GoodDollar-verified players can vote for
            us on Flow State. Vote for UbeGames and get a free Mystery Box 🎁
          </div>
        </div>

        {!address && <Notice tone="info">Connect your wallet to vote.</Notice>}
        {loadError && (
          <Notice tone="error" action={{ label: 'Retry', onClick: refresh }}>
            {loadError}
          </Notice>
        )}
        {actionError && <Notice tone="error">{actionError}</Notice>}

        {address && !status && !loadError && <Notice tone="info">Loading your voting status…</Notice>}

        {status && (
          <>
            <StepCard
              number={1}
              title="Verify with GoodDollar"
              done={verified}
              doneText="Verified"
              description="A one-time face scan by GoodDollar proves you are a real, unique person."
            >
              {!verified &&
                (waitingForVerification ? (
                  <Hint>Checking your verification… this can take a minute.</Hint>
                ) : (
                  <>
                    {fvReturn?.returned && (
                      <Hint>We couldn&apos;t confirm your verification yet. Try again if you didn&apos;t finish the scan.</Hint>
                    )}
                    <PrimaryButton onClick={startFaceVerification} disabled={busy}>
                      {action === 'verifying' ? 'Check your wallet…' : 'Verify my face'}
                    </PrimaryButton>
                  </>
                ))}
            </StepCard>

            <StepCard
              number={2}
              title="Become a voter"
              done={voter}
              doneText={`${status.votingPower.toString()} votes`}
              locked={!verified}
              description={
                <>
                  Open the GoodBuilders page, connect this wallet and tap <b>Check Voter Eligibility</b>. Then come
                  back here.
                </>
              }
            >
              {verified && !voter && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <PrimaryButton onClick={openCouncilPage} disabled={busy}>
                    Open GoodBuilders page
                  </PrimaryButton>
                  <SecondaryButton onClick={refresh} disabled={busy}>
                    Refresh
                  </SecondaryButton>
                </div>
              )}
            </StepCard>

            <StepCard
              number={3}
              title="Vote for UbeGames"
              done={voted}
              doneText={`${status.ourVotes.toString()} votes`}
              locked={!voter}
              description={voted ? 'Thank you for supporting UbeGames! 💙' : 'Give some or all of your votes to UbeGames.'}
            >
              {voter && (
                <VoteControls
                  key={status.availableVotes.toString()}
                  available={Number(status.availableVotes)}
                  voted={voted}
                  busy={busy}
                  action={action}
                  onVote={(n) => voteForUbeGames(BigInt(n))}
                />
              )}
            </StepCard>

            <StepCard
              number={4}
              title="Get your Mystery Box"
              locked={!voted}
              description="Every player who votes for UbeGames gets a free Mystery Box."
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  background: '#fef3c7',
                  color: '#92400e',
                  fontSize: 11,
                  fontWeight: 800,
                  borderRadius: 8,
                  padding: '4px 8px',
                }}
              >
                Coming soon
              </span>
            </StepCard>
          </>
        )}
      </div>
    </div>
  );
}

function VoteControls({ available, voted, busy, action, onVote }) {
  const [amount, setAmount] = useState(available);

  if (available === 0) {
    return voted ? null : (
      <Hint>
        You have given all your votes to other projects. To support UbeGames, move some votes on the GoodBuilders
        page.{' '}
        <button onClick={openCouncilPage} style={linkButtonStyle}>
          Open page
        </button>
      </Hint>
    );
  }

  const label =
    action === 'voting' ? 'Check your wallet…' : action === 'confirming' ? 'Confirming…' : voted ? `Add ${amount} more` : `Vote ${amount}`;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          background: COLORS.skyBlue + '26',
          borderRadius: 12,
          padding: 4,
        }}
      >
        <StepperButton onClick={() => setAmount((a) => Math.max(1, a - 1))} disabled={busy || amount <= 1}>
          −
        </StepperButton>
        <span style={{ minWidth: 34, textAlign: 'center', fontSize: 16, fontWeight: 900, color: COLORS.deepSpace }}>
          {amount}
        </span>
        <StepperButton onClick={() => setAmount((a) => Math.min(available, a + 1))} disabled={busy || amount >= available}>
          +
        </StepperButton>
      </div>
      <PrimaryButton onClick={() => onVote(amount)} disabled={busy}>
        {label}
      </PrimaryButton>
      <span style={{ fontSize: 11, color: COLORS.deepSpace, opacity: 0.55, fontWeight: 600 }}>
        {available} {available === 1 ? 'vote' : 'votes'} left
      </span>
    </div>
  );
}

function StepCard({ number, title, description, done, doneText, locked, children }) {
  return (
    <div
      style={{
        background: 'white',
        borderRadius: 16,
        padding: 16,
        boxShadow: '0 4px 14px rgba(2,48,71,0.08)',
        border: `2px solid ${done ? '#22c55e55' : 'transparent'}`,
        display: 'flex',
        gap: 12,
        opacity: locked ? 0.55 : 1,
      }}
    >
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: '50%',
          flexShrink: 0,
          background: done ? '#22c55e' : locked ? '#cbd5e1' : COLORS.blueGreen,
          color: 'white',
          fontSize: 14,
          fontWeight: 900,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {done ? '✓' : number}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: COLORS.deepSpace }}>{title}</span>
          {done && doneText && (
            <span
              style={{
                marginLeft: 'auto',
                fontSize: 11,
                fontWeight: 800,
                color: '#15803d',
                background: '#dcfce7',
                borderRadius: 8,
                padding: '3px 8px',
                whiteSpace: 'nowrap',
              }}
            >
              {doneText}
            </span>
          )}
        </div>
        <div style={{ fontSize: 12.5, lineHeight: 1.5, color: COLORS.deepSpace, opacity: 0.7 }}>{description}</div>
        {children}
      </div>
    </div>
  );
}

function PrimaryButton({ children, ...props }) {
  return (
    <button
      {...props}
      style={{
        alignSelf: 'flex-start',
        background: props.disabled ? '#94a3b8' : 'linear-gradient(135deg, #f97316, #fbbf24)',
        color: 'white',
        border: 'none',
        borderRadius: 12,
        padding: '10px 16px',
        fontSize: 13,
        fontWeight: 800,
        cursor: props.disabled ? 'default' : 'pointer',
      }}
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, ...props }) {
  return (
    <button
      {...props}
      style={{
        background: COLORS.skyBlue + '33',
        color: COLORS.deepSpace,
        border: 'none',
        borderRadius: 12,
        padding: '10px 14px',
        fontSize: 13,
        fontWeight: 700,
        cursor: props.disabled ? 'default' : 'pointer',
      }}
    >
      {children}
    </button>
  );
}

function StepperButton({ children, ...props }) {
  return (
    <button
      {...props}
      style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        border: 'none',
        background: 'white',
        color: COLORS.deepSpace,
        fontSize: 18,
        fontWeight: 900,
        cursor: props.disabled ? 'default' : 'pointer',
        opacity: props.disabled ? 0.4 : 1,
      }}
    >
      {children}
    </button>
  );
}

function Hint({ children }) {
  return <div style={{ fontSize: 12, lineHeight: 1.5, color: '#92400e', fontWeight: 600 }}>{children}</div>;
}

function Notice({ tone, children, action }) {
  const palette =
    tone === 'error'
      ? { bg: '#fee2e2', border: '#fca5a5', color: '#991b1b' }
      : { bg: '#e0f2fe', border: '#7dd3fc', color: '#0c4a6e' };
  return (
    <div
      style={{
        background: palette.bg,
        border: `1.5px solid ${palette.border}`,
        borderRadius: 12,
        padding: '10px 14px',
        fontSize: 12,
        color: palette.color,
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <span style={{ flex: 1 }}>{children}</span>
      {action && (
        <button onClick={action.onClick} style={{ ...linkButtonStyle, color: palette.color }}>
          {action.label}
        </button>
      )}
    </div>
  );
}

const linkButtonStyle = {
  background: 'none',
  border: 'none',
  padding: 0,
  font: 'inherit',
  fontWeight: 800,
  textDecoration: 'underline',
  color: 'inherit',
  cursor: 'pointer',
};
