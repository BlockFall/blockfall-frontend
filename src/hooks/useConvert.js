import { useCallback, useEffect, useState } from 'react';
import { usePublicClient, useWriteContract } from 'wagmi';
import { parseUnits } from 'viem';
import { useAccount } from '../wallet';
import { DEMO_MODE } from '../demo/config';
import { getDemoState } from '../demo/store';
import { demoDeposit } from '../demo/chain';
import blockFallAbi from '../abis/BlockFallGame.abi.js';
import erc20Abi from '../abis/erc20.abi.js';
import {
  APPROVAL_AMOUNTS,
  BLOCKFALL_GAME_ADDRESS,
  DEFAULT_CONVERT_CONFIG,
  FEE_BUFFER_USD,
  GD_TOKEN_ID,
  PAYMENT_TOKENS,
  STABLE_TOKEN_IDS,
} from '../constants.js';
import { api, getAuthedApi } from '../api.js';
import { ATTRIBUTION_SUFFIX } from '../attribution.js';
import { isUserRejection, to18 } from '../gd.js';
import { parseDepositType } from '../convert.js';
import { executeClaim } from './useClaim.js';

/**
 * Stablecoin ⇄ G$ conversion: two on-chain transactions.
 *   Step 1 (deposit): backend creates a deposit request, user buys the matching
 *                     conversion pack (CONVERSION_PACKS) with the "from" token.
 *                     MiniPay allows buy() but blocks deposit().
 *   Step 2 (claim):   backend verifies the deposit and signs a claim for the "to" token.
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
  // True once the deposit tx is confirmed on-chain (even if the backend submit then fails).
  const [depositSent, setDepositSent] = useState(false);

  const fail = useCallback((err, fallback) => {
    if (isUserRejection(err)) {
      setError('You rejected the transaction in your wallet.');
    } else {
      console.error(fallback, err);
      setError(err?.userMessage || fallback);
    }
  }, []);

  async function readBalance(tokenId) {
    if (DEMO_MODE) return getDemoState().balances[tokenId];
    return publicClient.readContract({
      address: PAYMENT_TOKENS[tokenId].address,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [address],
    });
  }

  /**
   * Step 1. `depositType` e.g. 'usdt_to_gd' or 'gd_to_usdt'; `amountHuman` is
   * in the "from" token and must be the price of conversion pack `packItemId`.
   */
  async function deposit(depositType, amountHuman, packItemId) {
    setError(null);
    setPayout(null);
    setDepositSent(false);
    const { fromId } = parseDepositType(depositType);
    const token = PAYMENT_TOKENS[fromId];
    const authedApi = getAuthedApi(address);
    if (!authedApi || !token) {
      setError('Please sign in again.');
      return false;
    }

    try {
      setStep('requesting');
      const amount = parseUnits(amountHuman, token.decimals);

      // Balance checks. Network fees are paid in stablecoin on MiniPay.
      const balance = await readBalance(fromId);
      if (fromId === GD_TOKEN_ID) {
        if (balance < amount) {
          setStep('idle');
          setError('Not enough G$.');
          return false;
        }
        const minFee = parseUnits(String(FEE_BUFFER_USD), 18);
        const stables = await Promise.all(STABLE_TOKEN_IDS.map(readBalance));
        if (!STABLE_TOKEN_IDS.some((id, i) => to18(stables[i], PAYMENT_TOKENS[id].decimals) >= minFee)) {
          setStep('idle');
          setError('You need about $0.01 of stablecoin in your wallet for the network fee.');
          return false;
        }
      } else if (balance < amount + parseUnits(String(FEE_BUFFER_USD), token.decimals)) {
        setStep('idle');
        setError(`Not enough ${token.symbol}. Keep about $0.01 extra for the network fee.`);
        return false;
      }

      // The pack's on-chain price must be exactly the amount being converted.
      if (!DEMO_MODE) {
        const price = await publicClient.readContract({
          address: BLOCKFALL_GAME_ADDRESS,
          abi: blockFallAbi,
          functionName: 'priceByItem',
          args: [BigInt(packItemId), token.address],
        });
        if (price !== amount) {
          const err = new Error(`Pack ${packItemId} price for ${token.symbol} is ${price}, expected ${amount}`);
          err.userMessage = 'This amount is not available yet. Please pick another one.';
          throw err;
        }
      }

      // 1. Signed deposit request from the backend (valid for 5 minutes)
      const requestQuote = async () => {
        const res = await authedApi.convert.request.$post({
          json: { deposit_type: depositType, amount: amountHuman },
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

      // Never send a deposit with an expired request: fetch a fresh one right
      // before the buy if this one is about to run out.
      const freshQuote = async () => {
        if (Date.parse(quote.expires_at) - Date.now() < QUOTE_SAFETY_MS) {
          quote = await requestQuote();
        }
        return quote;
      };

      const { hash, actionId } = DEMO_MODE
        ? await demoDeposit(fromId, freshQuote, setStep, packItemId)
        : await depositOnChain(freshQuote);

      // 3. Backend verifies the pack purchase and returns the signed claim
      setDepositSent(true);
      setStep('processing');
      const signedPayout = await submitDeposit(authedApi, hash, actionId);
      setPayout(signedPayout);
      setStep('claim_ready');
      return true;
    } catch (err) {
      setStep('idle');
      if (err?.depositSubmitted) {
        console.error('Deposit submit failed', err);
        setError('Your deposit went through. It will appear under "Ready to claim" in a minute or two.');
      } else {
        fail(err, 'The deposit failed. Please try again.');
      }
      return false;
    }

    // 2. Approve (if needed) and buy(packItemId, token): the pack's price is the
    // deposit; the backend matches the ItemBought event to the request (action_id).
    async function depositOnChain(freshQuote) {
      const amount = BigInt((await freshQuote()).amount);
      const allowance = await publicClient.readContract({
        address: token.address,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [address, BLOCKFALL_GAME_ADDRESS],
      });
      if (allowance < amount) {
        // Approve a large amount once (APPROVAL_AMOUNTS) so later conversions
        // and purchases skip this step.
        setStep('approving');
        const big = parseUnits(APPROVAL_AMOUNTS[fromId], token.decimals);
        const approveHash = await writeContractAsync({
          address: token.address,
          abi: erc20Abi,
          functionName: 'approve',
          args: [BLOCKFALL_GAME_ADDRESS, amount > big ? amount : big],
          dataSuffix: ATTRIBUTION_SUFFIX,
        });
        const approveReceipt = await publicClient.waitForTransactionReceipt({ hash: approveHash, confirmations: 1 });
        if (approveReceipt.status === 'reverted') throw new Error('Approve transaction reverted');
      }

      setStep('depositing');
      const fresh = await freshQuote();
      const hash = await writeContractAsync({
        address: BLOCKFALL_GAME_ADDRESS,
        abi: blockFallAbi,
        functionName: 'buy',
        args: [BigInt(packItemId), token.address],
        dataSuffix: ATTRIBUTION_SUFFIX,
      });
      setStep('confirming_deposit');
      const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
      if (receipt.status === 'reverted') throw new Error('Buy transaction reverted');
      return { hash, actionId: fresh.action_id };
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
    setDepositSent(false);
  }

  return { step, error, payout, depositSent, deposit, claim, reset, clearError: () => setError(null) };
}

// Retries /convert/submit a few times: RPC nodes can lag a block behind.
async function submitDeposit(authedApi, txHash, actionId) {
  let lastError = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await authedApi.convert.submit.$post({ json: { tx_hash: txHash, action_id: actionId } });
      if (res.ok) {
        const data = await res.json();
        return data.payout;
      }
      const body = await res.json().catch(() => null);
      lastError = `HTTP ${res.status}: ${body?.error ?? res.statusText}`;
      if (res.status >= 400 && res.status < 500 && res.status !== 404) break;
    } catch (err) {
      console.error('convert submit failed', err);
      lastError = err?.message ?? String(err);
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
  const err = new Error(`Deposit submission failed (tx ${txHash}). Last error: ${lastError}`);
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
        if (!cancelled && data?.rates) setConfig(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return config;
}
