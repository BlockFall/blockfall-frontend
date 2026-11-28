import { useCallback, useEffect, useState } from 'react';
import { usePublicClient, useSignMessage } from 'wagmi';
import { getAddress, zeroAddress } from 'viem';
import flowCouncilAbi from '../abis/FlowCouncil.abi.js';
import gdIdentityAbi from '../abis/GoodDollarIdentity.abi.js';
import {
  GD_IDENTITY_ADDRESS,
  GOODBUILDERS_COUNCIL_ADDRESS,
  UBEGAMES_RECIPIENT_ADDRESS,
} from '../constants.js';
import { createFaceVerificationLink, getFaceVerificationReturnUrl } from '../goodid.js';
import { isUserRejection } from '../gd.js';

const isUbeGames = (addr) => addr.toLowerCase() === UBEGAMES_RECIPIENT_ADDRESS.toLowerCase();

// The wallet's own error text, shown under our message so a failure inside
// MiniPay can be read off the screen.
function errorDetails(err) {
  const parts = [...new Set([err?.shortMessage, err?.details].filter(Boolean))];
  const text = parts.length ? parts.join(' | ') : String(err?.message ?? err);
  return text.length > 300 ? `${text.slice(0, 300)}…` : text;
}

/**
 * On-chain state of the "Vote and Earn" steps for a wallet:
 * GoodDollar face verification → votes for UbeGames on Flow State.
 * Voting itself happens on Flow State's page; this only reads the result.
 */
export function useGoodBuildersVote(rawAddress) {
  // Checksummed so viem accepts any casing (e.g. the demo-mode address).
  const address = rawAddress ? getAddress(rawAddress.toLowerCase()) : undefined;
  const publicClient = usePublicClient();
  const { signMessageAsync } = useSignMessage();
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [actionError, setActionError] = useState(null); // { message, details? }

  const refresh = useCallback(async () => {
    if (!address || !publicClient) return null;
    try {
      const [root, voter, votes] = await Promise.all([
        publicClient.readContract({
          address: GD_IDENTITY_ADDRESS,
          abi: gdIdentityAbi,
          functionName: 'getWhitelistedRoot',
          args: [address],
        }),
        publicClient.readContract({
          address: GOODBUILDERS_COUNCIL_ADDRESS,
          abi: flowCouncilAbi,
          functionName: 'voters',
          args: [address],
        }),
        publicClient.readContract({
          address: GOODBUILDERS_COUNCIL_ADDRESS,
          abi: flowCouncilAbi,
          functionName: 'getVotes',
          args: [address],
        }),
      ]);
      const votingPower = voter[1];
      const used = votes.reduce((sum, v) => sum + v.amount, 0n);
      const isVoter = votingPower > 0n;
      const next = {
        // Flow State also accepts some voters this Celo identity check misses
        // (e.g. verified elsewhere), so a registered voter counts as verified.
        isVerified: root !== zeroAddress || isVoter,
        isVoter,
        ourVotes: votes.find((v) => isUbeGames(v.recipient))?.amount ?? 0n,
        availableVotes: votingPower > used ? votingPower - used : 0n,
      };
      setStatus(next);
      setLoadError(null);
      return next;
    } catch (err) {
      console.error('GoodBuilders status read failed', err);
      setLoadError('Could not load your voting status. Please try again.');
      return null;
    }
  }, [address, publicClient]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Signs GoodDollar's message, then leaves the app for the GoodID face scan.
  // GoodID redirects back to the vote screen when it is done.
  const startFaceVerification = useCallback(async () => {
    setActionError(null);
    setVerifying(true);
    try {
      const link = await createFaceVerificationLink({
        address,
        signMessageAsync,
        returnUrl: getFaceVerificationReturnUrl(),
      });
      window.location.href = link;
    } catch (err) {
      console.error('Face verification link failed', err);
      setActionError(
        isUserRejection(err)
          ? { message: 'You rejected the signature.' }
          : { message: 'Could not start face verification.', details: errorDetails(err) }
      );
      setVerifying(false);
    }
  }, [address, signMessageAsync]);

  return { status, loadError, verifying, actionError, refresh, startFaceVerification };
}
