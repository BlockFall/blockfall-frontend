import { useState } from 'react';
import { usePublicClient, useWriteContract } from 'wagmi';
import { useAccount } from '../wallet';
import { DEMO_MODE } from '../demo/config';
import { demoBuyItem } from '../demo/chain';
import { parseUnits } from 'viem';
import erc20Abi from '../abis/erc20.abi.js';
import blockFallAbi from '../abis/BlockFallGame.abi.js';
import {
  APPROVAL_AMOUNTS,
  BLOCKFALL_GAME_ADDRESS,
  GD_TOKEN_ID,
  GD_ADDRESS,
  PAYMENT_TOKENS,
  STABLE_TOKEN_IDS,
  FEE_BUFFER_USD,
} from '../constants.js';
import { submitWithRetry } from '../pendingRequests.js';
import { ATTRIBUTION_SUFFIX } from '../attribution.js';
import { isUserRejection, to18 } from '../gd.js';

// txStatus: null | 'awaiting_wallet' | 'confirming' | 'rejected' | 'error' | 'success'

// Shown when the wallet has too little G$; screens offer a "Get G$" button for it.
export const NOT_ENOUGH_GD = 'Not enough G$. Convert some stablecoin to G$ to buy energy.';
export const NOT_ENOUGH_FEE =
  'You need a little stablecoin (about $0.01) in your wallet to pay the network fee.';

// One-time G$ allowance so most purchases need a single wallet confirmation.
const GD_APPROVAL_AMOUNT = parseUnits(APPROVAL_AMOUNTS[GD_TOKEN_ID], 18);

export function usePlayGame() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [txStatus, setTxStatus] = useState(null);
  const [balanceError, setBalanceError] = useState(null);

  async function hasFeeBalance() {
    const balances = await Promise.all(
      STABLE_TOKEN_IDS.map((id) =>
        publicClient.readContract({
          address: PAYMENT_TOKENS[id].address,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [address],
        })
      )
    );
    const minFee = parseUnits(String(FEE_BUFFER_USD), 18);
    return STABLE_TOKEN_IDS.some((id, i) => to18(balances[i], PAYMENT_TOKENS[id].decimals) >= minFee);
  }

  async function buyItem(itemTypeId) {
    setBalanceError(null);
    setTxStatus('awaiting_wallet');
    try {
      if (DEMO_MODE) {
        const ok = await demoBuyItem(itemTypeId, {
          setTxStatus,
          setBalanceError,
          notEnoughGd: NOT_ENOUGH_GD,
          notEnoughFee: NOT_ENOUGH_FEE,
        });
        if (ok) setTxStatus('success');
        return ok;
      }

      // 1. G$ price and balance
      const [price, gdBalance] = await Promise.all([
        publicClient.readContract({
          address: BLOCKFALL_GAME_ADDRESS,
          abi: blockFallAbi,
          functionName: 'priceByItem',
          args: [BigInt(itemTypeId), GD_ADDRESS],
        }),
        publicClient.readContract({
          address: GD_ADDRESS,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [address],
        }),
      ]);

      if (price === 0n) {
        throw new Error(`No G$ price set for item ${itemTypeId}`);
      }

      if (gdBalance < price) {
        setTxStatus(null);
        setBalanceError(NOT_ENOUGH_GD);
        return false;
      }

      // 2. Network fees are paid in stablecoin on MiniPay
      if (!(await hasFeeBalance())) {
        setTxStatus(null);
        setBalanceError(NOT_ENOUGH_FEE);
        return false;
      }

      // 3. Approve G$ if needed
      const allowance = await publicClient.readContract({
        address: GD_ADDRESS,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [address, BLOCKFALL_GAME_ADDRESS],
      });

      if (allowance < price) {
        const approvalAmount = price > GD_APPROVAL_AMOUNT ? price : GD_APPROVAL_AMOUNT;
        const approveTxHash = await writeContractAsync({
          address: GD_ADDRESS,
          abi: erc20Abi,
          functionName: 'approve',
          args: [BLOCKFALL_GAME_ADDRESS, approvalAmount],
          dataSuffix: ATTRIBUTION_SUFFIX,
        });
        setTxStatus('confirming');
        const approveReceipt = await publicClient.waitForTransactionReceipt({
          hash: approveTxHash,
          confirmations: 1,
        });
        if (approveReceipt.status === 'reverted') {
          throw new Error('Approve transaction reverted');
        }
        setTxStatus('awaiting_wallet');
      }

      // 4. buy(itemTypeId, G$)
      const buyTxHash = await writeContractAsync({
        address: BLOCKFALL_GAME_ADDRESS,
        abi: blockFallAbi,
        functionName: 'buy',
        args: [BigInt(itemTypeId), GD_ADDRESS],
        dataSuffix: ATTRIBUTION_SUFFIX,
      });
      setTxStatus('confirming');
      const buyReceipt = await publicClient.waitForTransactionReceipt({
        hash: buyTxHash,
        confirmations: 1,
      });
      if (buyReceipt.status === 'reverted') {
        throw new Error('Buy transaction reverted');
      }

      // 5. Submit tx_hash to backend; persisted across refresh, retried up to 3 times.
      const submitOk = await submitWithRetry(address, 'purchase_submit', { tx_hash: buyTxHash });
      if (!submitOk) throw new Error('Purchase submission failed');

      setTxStatus('success');
      return true;
    } catch (err) {
      if (isUserRejection(err)) {
        setTxStatus('rejected');
      } else {
        console.log('Transaction error', err);
        setTxStatus('error');
      }
      return false;
    }
  }

  async function startPlay() {
    return buyItem(1);
  }

  function resetTxStatus() {
    setTxStatus(null);
  }

  function resetBalanceError() {
    setBalanceError(null);
  }

  return { startPlay, buyItem, txStatus, resetTxStatus, balanceError, resetBalanceError };
}
