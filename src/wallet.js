import { useAccount as useWagmiAccount } from 'wagmi';
import { DEMO_ADDRESS, DEMO_MODE } from './demo/config';

const DEMO_ACCOUNT = { address: DEMO_ADDRESS, isConnected: true, connector: { id: 'demo' } };

// wagmi's useAccount, replaced by a fake connected wallet in demo mode.
export function useAccount() {
  const account = useWagmiAccount();
  return DEMO_MODE ? DEMO_ACCOUNT : account;
}
