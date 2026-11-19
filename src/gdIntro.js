// One-time "BlockFall now uses G$" intro, remembered per browser together with
// the reward token it was shown for. When the backend switches daily rewards
// (e.g. USDT → G$), everyone sees the intro once more with the new message.
const SEEN_KEY = 'blockfall_gd_intro_seen_v1';

export function hasSeenGdIntro(rewardSymbol) {
  try {
    return localStorage.getItem(SEEN_KEY) === rewardSymbol;
  } catch {
    return true; // storage blocked: don't nag on every visit
  }
}

export function markGdIntroSeen(rewardSymbol) {
  try {
    localStorage.setItem(SEEN_KEY, rewardSymbol);
  } catch {
    /* ignore */
  }
}
