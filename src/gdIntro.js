// One-time "BlockFall now uses G$" intro, remembered per browser.
const SEEN_KEY = 'blockfall_gd_intro_seen_v1';

export function hasSeenGdIntro() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return true; // storage blocked: don't nag on every visit
  }
}

export function markGdIntroSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}
