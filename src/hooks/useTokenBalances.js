import { useReadContracts } from 'wagmi';
import { useAccount } from '../wallet';
import { DEMO_MODE } from '../demo/config';
import { useDemoState } from '../demo/store';
import erc20Abi from '../abis/erc20.abi.js';
import { GD_TOKEN_ID, PAYMENT_TOKENS, STABLE_TOKEN_IDS } from '../constants.js';

const TOKEN_IDS = [GD_TOKEN_ID, ...STABLE_TOKEN_IDS];

/**
 * Live balances for G$ and the convertible stablecoins of the connected
 * wallet. Returns { balances: { [tokenId]: bigint | undefined }, gdBalance, refetch }.
 */
export function useTokenBalances() {
  const { address } = useAccount();
  const demo = useDemoState();
  const { data, refetch, isLoading } = useReadContracts({
    contracts: TOKEN_IDS.map((id) => ({
      address: PAYMENT_TOKENS[id].address,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [address],
    })),
    query: { enabled: !!address && !DEMO_MODE, refetchInterval: 15_000 },
  });

  if (DEMO_MODE) {
    return { balances: demo.balances, gdBalance: demo.balances[GD_TOKEN_ID], refetch: () => {}, isLoading: false };
  }

  const balances = {};
  TOKEN_IDS.forEach((id, i) => {
    const r = data?.[i];
    balances[id] = r?.status === 'success' ? r.result : undefined;
  });

  return { balances, gdBalance: balances[GD_TOKEN_ID], refetch, isLoading };
}
