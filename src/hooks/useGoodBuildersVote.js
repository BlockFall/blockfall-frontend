import { useCallback, useEffect, useState } from 'react';
import { usePublicClient, useSignMessage, useWriteContract } from 'wagmi';
import { getAddress, zeroAddress } from 'viem';
import flowCouncilAbi from '../abis/FlowCouncil.abi.js';
import gdIdentityAbi from '../abis/GoodDollarIdentity.abi.js';
import {
  GD_IDENTITY_ADDRESS,
  GOODBUILDERS_COUNCIL_ADDRESS,
  UBEGAMES_RECIPIENT_ADDRESS,
} from '../constants.js';
import { ATTRIBUTION_SUFFIX } from '../attribution.js';
import { createFaceVerificationLink, getFaceVerificationReturnUrl } from '../goodid.js';
import { isUserRejection } from '../gd.js';

const isUbeGames = (addr) => addr.toLowerCase() === UBEGAMES_RECIPIENT_ADDRESS.toLowerCase();

/**
 * On-chain state of the "Vote and Earn" steps for a wallet:
 * GoodDollar face verification → Flow State voter → votes for UbeGames.
 */
export function useGoodBuildersVote(rawAddress) {
  // Checksummed so viem accepts any casing (e.g. the demo-mode address).
  const address = rawAddress ? getAddress(rawAddress.toLowerCase()) : undefined;
  const publicClient = usePublicClient();
  const { signMessageAsync } = useSignMessage();
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [action, setAction] = useState(null); // null | 'verifying' | 'voting' | 'confirming'
  const [actionError, setActionError] = useState(null);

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
      const next = {
        isVerified: root !== zeroAddress,
        isVoter: votingPower > 0n,
        votingPower,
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
    setAction('verifying');
    try {
      const link = await createFaceVerificationLink({
        address,
        signMessageAsync,
        returnUrl: getFaceVerificationReturnUrl(),
      });
      window.location.href = link;
    } catch (err) {
      console.error('Face verification link failed', err);
      setActionError(isUserRejection(err) ? 'You rejected the signature.' : 'Could not start face verification.');
      setAction(null);
    }
  }, [address, signMessageAsync]);

  // `extraVotes` are added on top of the votes UbeGames already has from this
  // wallet; vote() takes the new total per recipient and leaves the others as is.
  const voteForUbeGames = useCallback(
    async (extraVotes) => {
      if (!status) return false;
      setActionError(null);
      setAction('voting');
      try {
        const hash = await writeContractAsync({
          address: GOODBUILDERS_COUNCIL_ADDRESS,
          abi: flowCouncilAbi,
          functionName: 'vote',
          args: [[{ recipient: UBEGAMES_RECIPIENT_ADDRESS, amount: status.ourVotes + extraVotes }]],
          dataSuffix: ATTRIBUTION_SUFFIX,
        });
        setAction('confirming');
        const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
        if (receipt.status === 'reverted') throw new Error('Vote transaction reverted');
        await refresh();
        return true;
      } catch (err) {
        console.error('Vote failed', err);
        setActionError(isUserRejection(err) ? 'You rejected the transaction.' : 'Voting failed. Please try again.');
        return false;
      } finally {
        setAction(null);
      }
    },
    [status, writeContractAsync, publicClient, refresh]
  );

  return { status, loadError, action, actionError, refresh, startFaceVerification, voteForUbeGames };
}
