import { compressToEncodedURIComponent } from 'lz-string';
import { getAddress } from 'viem';
import { GOODDOLLAR_FV_URL } from './constants';

// Same flow as IdentitySDK.generateFVLink in @goodsdks/citizen-sdk 1.2.8
// (redirect mode). The SDK itself ships its build tools as runtime
// dependencies, so the link is built here with the same message and params.
const FV_IDENTIFIER_MSG = `Sign this message to request verifying your account <account> and to create your own secret unique identifier for your anonymized record.
You can use this identifier in the future to delete this anonymized record.
WARNING: do not sign this message unless you trust the website/application requesting this signature.`;

const CELO_CHAIN_ID = 42220;

// GoodID sends the user back to our page after face verification. These mark
// that return so the app can reopen the vote screen.
const RETURN_PARAM = 'screen=vote';

export function getFaceVerificationReturnUrl() {
  return `${window.location.origin}${window.location.pathname}?${RETURN_PARAM}`;
}

// Matched loosely: GoodID appends `verified=true` to the return URL and the
// exact separator it uses is not documented.
export function readFaceVerificationReturn() {
  const query = window.location.search;
  const returned = /[?&]screen=vote\b/.test(query);
  return { returned, verified: returned && /[?&]verified=true\b/.test(query) };
}

export function clearFaceVerificationReturn() {
  window.history.replaceState({}, document.title, window.location.pathname);
}

/**
 * Asks the wallet to sign GoodDollar's face-verification message and returns
 * the GoodID URL that runs the face scan for that wallet.
 */
export async function createFaceVerificationLink({ address, signMessageAsync, returnUrl }) {
  const account = getAddress(address);
  const fvsig = await signMessageAsync({ message: FV_IDENTIFIER_MSG.replace('<account>', account) });
  const params = {
    account,
    nonce: Math.floor(Date.now() / 1000).toString(),
    fvsig,
    chain: CELO_CHAIN_ID,
    rdu: returnUrl,
  };
  const url = new URL(GOODDOLLAR_FV_URL);
  url.searchParams.append('lz', compressToEncodedURIComponent(JSON.stringify(params)));
  return url.toString();
}
