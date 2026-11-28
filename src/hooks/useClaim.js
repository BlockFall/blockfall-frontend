import { useState } from 'react';
import { usePublicClient, useWriteContract } from 'wagmi';
import { useAccount } from '../wallet';
import { DEMO_MODE } from '../demo/config';
import { demoClaim } from '../demo/chain';
import blockFallAbi from '../abis/BlockFallGame.abi.js';
import { BLOCKFALL_GAME_ADDRESS, PAYMENT_TOKENS } from '../constants.js';
import { getAuthedApi } from '../api.js';
import { ATTRIBUTION_SUFFIX } from '../attribution.js';
import { isUserRejection } from '../gd.js';

/**
 * Sends claim() for a backend-signed payout (daily reward or G$ conversion),
 * waits for confirmation and reports the tx hash to the backend.
 * `onConfirming` fires once the wallet has signed and the tx is pending.
 */
export async function executeClaim({ writeContractAsync, publicClient, address, pendingClaim, onConfirming }) {
  const tokenInfo = PAYMENT_TOKENS[pendingClaim.payment_token];
  if (!tokenInfo) throw new Error(`Unknown payment token ${pendingClaim.payment_token}`);
  if (DEMO_MODE) return demoClaim(pendingClaim, onConfirming);

  const txHash = await writeContractAsync({
    address: BLOCKFALL_GAME_ADDRESS,
    abi: blockFallAbi,
    functionName: 'claim',
    args: [
      BigInt(pendingClaim.action_id),
      tokenInfo.address,
      BigInt(pendingClaim.amount),
      pendingClaim.signature,
    ],
    dataSuffix: ATTRIBUTION_SUFFIX,
  });
  onConfirming?.();
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, confirmations: 1 });
  if (receipt.status === 'reverted') {
    throw new Error('Claim transaction reverted');
  }

  // The backend also backfills claims from chain events, so a failed submit
  // here is not fatal.
  const authedApi = getAuthedApi(address);
  if (authedApi) {
    try {
      await authedApi.user_claims.submit.$post({ json: { tx_hash: txHash } });
    } catch (err) {
      console.error('claim submit failed', err);
    }
  }
  return txHash;
}

export function useClaim() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [txStatus, setTxStatus] = useState(null);
  const [claimingId, setClaimingId] = useState(null);

  async function claim(pendingClaim) {
    if (!PAYMENT_TOKENS[pendingClaim.payment_token]) {
      setTxStatus('error');
      return false;
    }

    setClaimingId(pendingClaim.payout_id);
    setTxStatus('awaiting_wallet');
    try {
      await executeClaim({
        writeContractAsync,
        publicClient,
        address,
        pendingClaim,
        onConfirming: () => setTxStatus('confirming'),
      });
      setTxStatus('success');
      return true;
    } catch (err) {
      if (!isUserRejection(err)) console.error('Claim error', err);
      setTxStatus(isUserRejection(err) ? 'rejected' : 'error');
      return false;
    } finally {
      setClaimingId(null);
    }
  }

  function resetTxStatus() {
    setTxStatus(null);
  }

  return { claim, txStatus, claimingId, resetTxStatus };
}
