import { GOODBUILDERS_COUNCIL_URL } from './constants';

// Votes are cast on Flow State's GoodBuilders page. MiniPay's webview has no
// tabs, so the player leaves BlockFall and comes back by going back or by
// reopening the app. A short-lived mark lets the app reopen the vote screen
// and look for the new vote.
const VISIT_KEY = 'blockfall.flowStateVisit';
const VISIT_TTL_MS = 60 * 60 * 1000;

export function openCouncilPage() {
  if (window.ethereum?.isMiniPay) {
    try {
      localStorage.setItem(VISIT_KEY, String(Date.now()));
    } catch {
      // Storage blocked: the player can still reopen the vote screen by hand.
    }
    window.location.href = GOODBUILDERS_COUNCIL_URL;
  } else {
    window.open(GOODBUILDERS_COUNCIL_URL, '_blank', 'noopener');
  }
}

export function readCouncilReturn() {
  try {
    const at = Number(localStorage.getItem(VISIT_KEY));
    return at > 0 && Date.now() - at < VISIT_TTL_MS;
  } catch {
    return false;
  }
}

export function clearCouncilReturn() {
  try {
    localStorage.removeItem(VISIT_KEY);
  } catch {
    // Nothing to clear.
  }
}
