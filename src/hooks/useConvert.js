import { useCallback, useEffect, useState } from 'react';
import { usePublicClient, useWriteContract } from 'wagmi';
import { useAccount } from '../wallet';
import { DEMO_MODE } from '../demo/config';
import { getDemoState } from '../demo/store';
import { demoDeposit } from '../demo/chain';
import { parseUnits } from 'viem';
import erc20Abi from '../abis/erc20.abi.js';
import blockFallAbi from '../abis/BlockFallGame.abi.js';
import { BLOCKFALL_GAME_ADDRESS, DEFAULT_CONVERT_CONFIG, PAYMENT_TOKENS, FEE_BUFFER_USD } from '../constants.js';
import { api, getAuthedApi } from '../api.js';
import { ATTRIBUTION_SUFFIX } from '../attribution.js';
import { isUserRejection } from '../gd.js';
import { executeClaim } from './useClaim.js';

/**
 * Stablecoin → G$ conversion: two on-chain transactions.
 *   Step 1 (deposit): backend signs deposit params, user deposits stablecoin.
 *   Step 2 (claim):   backend verifies the deposit and signs a G$ claim.
 *
 * step: 'idle'
 *     | 'requesting' | 'approving' | 'depositing' | 'confirming_deposit' | 'processing'   (step 1)
 *     | 'claim_ready' | 'claiming' | 'confirming_claim'                                  (step 2)
 *     | 'done'
 */
// Treat a deposit request as expired this long before its expires_at, so the
// deposit tx is never signed with a request that is about to run out.
const QUOTE_SAFETY_MS = 30_000;

export function useConvert() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [step, setStep] = useState('idle');
  const [error, setError] = useState(null);
  const [payout, setPayout] = useState(null);

  const fail = useCallback((err, fallback) => {
    if (isUserRejection(err)) {
      setError('You rejected the transaction in your wallet.');
    } else {
      console.error(fallback, err);
      setError(err?.userMessage || fallback);
    }
  }, []);

  async function deposit(tokenId, amountUsd) {
    setError(null);
    setPayout(null);
    const token = PAYMENT_TOKENS[tokenId];
    const authedApi = getAuthedApi(address);
    if (!authedApi || !token) {
      setError('Please sign in again.');
      return false;
    }

    try {
      // Balance check: amount + a little left for the network fee
      setStep('requesting');
      const amount = parseUnits(amountUsd, token.decimals);
      const feeBuffer = parseUnits(String(FEE_BUFFER_USD), token.decimals);
      const balance = DEMO_MODE
        ? getDemoState().balances[tokenId]
        : await publicClient.readContract({
            address: token.address,
            abi: erc20Abi,
            functionName: 'balanceOf',
            args: [address],
          });
      if (balance < amount + feeBuffer) {
        setStep('idle');
        setError(`Not enough ${token.symbol}. Keep about $0.01 extra for the network fee.`);
        return false;
      }

      // 1. Signed deposit request from the backend (valid for 5 minutes)
      const requestQuote = async () => {
        const res = await authedApi.convert.request.$post({
          json: { payment_token: tokenId, amount_usd: amountUsd },
        });
        const data = await res.json();
        if (!res.ok) {
          const err = new Error(data?.error || 'Deposit request failed');
          err.userMessage = data?.error || 'Could not start the conversion. Please try again.';
          throw err;
        }
        return data;
      };
      let quote = await requestQuote();

      // Never send a deposit with an expired request (e.g. the user took a
      // while to approve): fetch a fresh one right before the deposit tx.
      const freshQuote = async () => {
        if (Date.parse(quote.expires_at) - Date.now() < QUOTE_SAFETY_MS) {
          quote = await requestQuote();
        }
        return quote;
      };

      let depositHash;
      if (DEMO_MODE) {
        depositHash = await demoDeposit(tokenId, quote, freshQuote, setStep);
      } else {
        depositHash = await depositOnChain(quote, freshQuote);
      }

      // 4. Backend verifies the deposit and returns the signed G$ claim
      setStep('processing');
      const signedPayout = await submitDeposit(authedApi, depositHash);
      setPayout(signedPayout);
      setStep('claim_ready');
      return true;
    } catch (err) {
      setStep('idle');
      if (err?.depositSubmitted) {
        setError(
          'Your deposit went through. Your G$ will appear under "Ready to claim" in a minute or two.'
        );
      } else {
        fail(err, 'The deposit failed. Please try again.');
      }
      return false;
    }

    async function depositOnChain(initialQuote, freshQuote) {
      const amount = BigInt(initialQuote.amount);
      // 2. Approve the stablecoin if needed (exact amount)
      const allowance = await publicClient.readContract({
        address: token.address,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [address, BLOCKFALL_GAME_ADDRESS],
      });
      if (allowance < amount) {
        setStep('approving');
        const approveHash = await writeContractAsync({
          address: token.address,
          abi: erc20Abi,
          functionName: 'approve',
          args: [BLOCKFALL_GAME_ADDRESS, amount],
          dataSuffix: ATTRIBUTION_SUFFIX,
        });
        const approveReceipt = await publicClient.waitForTransactionReceipt({ hash: approveHash, confirmations: 1 });
        if (approveReceipt.status === 'reverted') throw new Error('Approve transaction reverted');
      }

      // 3. deposit(actionId, token, amount, signature)
      setStep('depositing');
      const quote = await freshQuote();
      const depositHash = await writeContractAsync({
        address: BLOCKFALL_GAME_ADDRESS,
        abi: blockFallAbi,
        functionName: 'deposit',
        args: [BigInt(quote.action_id), token.address, BigInt(quote.amount), quote.signature],
        dataSuffix: ATTRIBUTION_SUFFIX,
      });
      setStep('confirming_deposit');
      const receipt = await publicClient.waitForTransactionReceipt({ hash: depositHash, confirmations: 1 });
      if (receipt.status === 'reverted') throw new Error('Deposit transaction reverted');
      return depositHash;
    }
  }

  async function claim(target = payout) {
    if (!target) return false;
    setError(null);
    setPayout(target);
    setStep('claiming');
    try {
      await executeClaim({
        writeContractAsync,
        publicClient,
        address,
        pendingClaim: target,
        onConfirming: () => setStep('confirming_claim'),
      });
      setStep('done');
      return true;
    } catch (err) {
      setStep('claim_ready');
      fail(err, 'The claim failed. Please try again.');
      return false;
    }
  }

  function reset() {
    setStep('idle');
    setError(null);
    setPayout(null);
  }

  return { step, error, payout, deposit, claim, reset, clearError: () => setError(null) };
}

// Retries /convert/submit a few times: RPC nodes can lag a block behind.
async function submitDeposit(authedApi, txHash) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await authedApi.convert.submit.$post({ json: { tx_hash: txHash } });
      if (res.ok) {
        const data = await res.json();
        return data.payout;
      }
      if (res.status >= 400 && res.status < 500 && res.status !== 404) break;
    } catch (err) {
      console.error('convert submit failed', err);
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
  const err = new Error('Deposit submission failed');
  err.depositSubmitted = true;
  throw err;
}

/** Rate and limits from the backend, with constants as fallback. */
export function useConvertConfig() {
  const [config, setConfig] = useState(DEFAULT_CONVERT_CONFIG);
  useEffect(() => {
    let cancelled = false;
    api.convert.config
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.gd_per_usd) setConfig(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return config;
}
