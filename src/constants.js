export const BLOCKFALL_GAME_ADDRESS = '0x8388DdfD12da76adA04BcF38De85F861fA3FeE54';
export const USDT_ADDRESS = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
export const USDC_ADDRESS = '0xcebA9300f2b948710d2653dD7B07f33A8B32118C';
export const USDm_ADDRESS = '0x765DE816845861e75A25fCA122bb6898B8B1282a';
export const GD_ADDRESS = '0x62B8B11039FcfE5aB0C56E502b1C372A3d2a9c7A'; // GoodDollar (G$)

export const GD_TOKEN_ID = 4;

export const PAYMENT_TOKENS = {
  1: { address: USDT_ADDRESS, symbol: 'USDT', decimals: 6 },
  2: { address: USDC_ADDRESS, symbol: 'USDC', decimals: 6 },
  3: { address: USDm_ADDRESS, symbol: 'USDm', decimals: 18 },
  4: { address: GD_ADDRESS, symbol: 'G$', decimals: 18 },
};

export const GD_TOKEN = PAYMENT_TOKENS[GD_TOKEN_ID];

// Stablecoins that can be converted to and from G$ (priority order for defaults).
export const STABLE_TOKEN_IDS = [1, 2, 3];

// Static G$ item prices ($1 = 10,000 G$), matching the on-chain prices.
// Item type ids match the contract: 1-4 energy packages, 101 mystery box.
export const GD_ITEM_PRICES = { 1: 100, 2: 700, 3: 1500, 4: 2500, 101: 2000 };
export const MYSTERY_BOX_ITEM_TYPE = 101;

// Fallbacks only — the live values come from GET /convert/config on the backend.
export const DEFAULT_CONVERT_CONFIG = {
  // G$ per 1 USD: item prices, buying G$ (stablecoin → G$), selling G$ (G$ → stablecoin)
  rates: { item: '10000', buy: '8500', sell: '9000' },
  max_usd: '20',
  // Token daily rewards are paid in; the backend switches this (DAILY_PAYOUT_TOKEN_ID).
  reward_token: { id: 4, symbol: 'G$', decimals: 18 },
};

// MiniPay pays network fees in stablecoin, so keep a little stablecoin aside.
export const FEE_BUFFER_USD = 0.01;

// "Vote and Earn": GoodBuilders Season 5 runs as a Flow State Flow Council on
// Celo. Only GoodDollar face-verified wallets can become voters there.
// Turns the whole promotion (home button and vote screen) on or off.
export const VOTING_PROMOTION_ENABLED = false;
export const GD_IDENTITY_ADDRESS = '0xC361A6E67822a0EDc17D899227dd9FC50BD62F42'; // GoodDollar IdentityV4 (proxy)
export const GOODBUILDERS_COUNCIL_ADDRESS = '0x889e0aADaA3F8B28A794ef70dA147827C620a590';
export const UBEGAMES_RECIPIENT_ADDRESS = '0xdDAbEBa1C309bF171Cd5E60E863CA14cf84bF2E0';
export const GOODBUILDERS_COUNCIL_URL =
  'https://flowstate.network/flow-councils/42220/0x889e0aadaa3f8b28a794ef70da147827c620a590';
export const GOODDOLLAR_FV_URL = 'https://goodid.gooddollar.org';
