import { useEffect, useState } from 'react';
import { COLORS } from '../game/constants';
import BackButton from '../components/BackButton';
import { useGoodBuildersVote } from '../hooks/useGoodBuildersVote';
import { clearCouncilReturn, openCouncilPage, readCouncilReturn } from '../flowState';

// After coming back, the new whitelist entry or vote can take a moment to show.
const POLL_MS = 5000;
const POLL_TRIES = 12;

export default function VoteScreen({ onGoHome, address, returnedFrom: initialReturn }) {
  const { status, loadError, verifying, actionError, refresh, startFaceVerification } = useGoodBuildersVote(address);
  const [returnedFrom, setReturnedFrom] = useState(initialReturn); // 'goodid' | 'flowstate' | null
  const [pollsLeft, setPollsLeft] = useState(initialReturn ? POLL_TRIES : 0);

  const verified = !!status?.isVerified;
  const voted = (status?.ourVotes ?? 0n) > 0n;

  // Poll until the verification or vote we came back for shows up on-chain.
  const lookingFor = returnedFrom === 'goodid' ? !verified : returnedFrom === 'flowstate' ? !voted : false;
  const polling = pollsLeft > 0 && !!status && lookingFor;
  useEffect(() => {
    if (!polling) return;
    const t = setTimeout(() => {
      refresh();
      setPollsLeft((n) => n - 1);
    }, POLL_MS);
    return () => clearTimeout(t);
  }, [polling, pollsLeft, refresh]);

  // Back on this page without a reload (another tab, or the browser restored
  // it from cache): read the status again, and poll if we sent them to vote.
  useEffect(() => {
    const onBack = () => {
      if (document.visibilityState !== 'visible') return;
      refresh();
      if (readCouncilReturn()) {
        clearCouncilReturn();
        setReturnedFrom('flowstate');
        setPollsLeft(POLL_TRIES);
      }
    };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('pageshow', onBack);
    return () => {
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('pageshow', onBack);
    };
  }, [refresh]);

  const checkedWithoutResult = pollsLeft === 0 && lookingFor;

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
        {actionError && (
          <Notice tone="error" details={actionError.details}>
            {actionError.message}
          </Notice>
        )}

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
                (polling ? (
                  <Hint>Checking your verification… this can take a minute.</Hint>
                ) : (
                  <>
                    {returnedFrom === 'goodid' && checkedWithoutResult && (
                      <Hint>We couldn&apos;t confirm your verification yet. Try again if you didn&apos;t finish the scan.</Hint>
                    )}
                    <PrimaryButton onClick={startFaceVerification} disabled={verifying}>
                      {verifying ? 'Check your wallet…' : 'Verify my face'}
                    </PrimaryButton>
                  </>
                ))}
            </StepCard>

            <StepCard
              number={2}
              title="Vote for UbeGames on GoodBuilders"
              done={voted}
              doneText={`${status.ourVotes.toString()} ${status.ourVotes === 1n ? 'vote' : 'votes'}`}
              locked={!verified}
              description={
                voted
                  ? 'Thank you for supporting UbeGames! 💙'
                  : 'Voting happens on the GoodBuilders page on Flow State. Here is how:'
              }
            >
              {verified && !voted && (
                <>
                  <ol
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      fontSize: 12.5,
                      lineHeight: 1.6,
                      color: COLORS.deepSpace,
                    }}
                  >
                    <li>
                      Tap <b>Go to GoodBuilders</b> and connect this wallet.
                    </li>
                    <li>
                      Tap <b>Check Voter Eligibility</b>.
                    </li>
                    <li>
                      Find <b>UbeGames</b> in the list (projects are shuffled) and tap <b>Add to Ballot</b>.
                    </li>
                    <li>
                      Choose your votes, tap <b>Submit</b> and confirm in your wallet.
                    </li>
                    <li>Come back to BlockFall. We&apos;ll check your vote automatically.</li>
                  </ol>
                  {status.isVoter && status.availableVotes === 0n && (
                    <Hint>
                      You&apos;ve given all your votes to other projects. On the ballot, lower another project&apos;s
                      votes to free some for UbeGames.
                    </Hint>
                  )}
                  {polling ? (
                    <Hint>Checking your vote…</Hint>
                  ) : (
                    returnedFrom === 'flowstate' &&
                    checkedWithoutResult && (
                      <Hint>
                        We couldn&apos;t find a vote for UbeGames from this wallet yet. If you just voted, tap Check my
                        vote in a moment.
                      </Hint>
                    )
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <PrimaryButton onClick={openCouncilPage}>Go to GoodBuilders</PrimaryButton>
                    <SecondaryButton onClick={refresh}>Check my vote</SecondaryButton>
                  </div>
                </>
              )}
            </StepCard>

            <StepCard
              number={3}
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

function Hint({ children }) {
  return <div style={{ fontSize: 12, lineHeight: 1.5, color: '#92400e', fontWeight: 600 }}>{children}</div>;
}

function Notice({ tone, children, details, action }) {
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
      <div style={{ flex: 1, minWidth: 0 }}>
        {children}
        {details && (
          <div style={{ marginTop: 4, fontSize: 10.5, fontWeight: 500, opacity: 0.8, wordBreak: 'break-word' }}>
            {details}
          </div>
        )}
      </div>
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
