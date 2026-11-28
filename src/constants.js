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

// One-time token allowance for the game contract, so later buys (energy,
// conversion packs) need a single wallet confirmation. Human amounts per
// token id: 100 USDT/USDC/USDm, 1,000,000 G$ (~$110).
export const APPROVAL_AMOUNTS = { 1: '100', 2: '100', 3: '100', 4: '1000000' };

// Conversion packs: fixed-price contract items bought with buy() to pay a
// conversion (MiniPay blocks deposit() but allows buy()).
// Same ids/amounts as CONVERSION_PACKS in the backend and setup-game.ts.
//   buy:  Buy G$, priced in the chosen stablecoin (amount in USD)
//   sell: Sell G$, priced in G$ (amount in G$)
export const CONVERSION_PACKS = {
  buy: [
    { itemId: 401, amount: '0.01' },
    { itemId: 402, amount: '0.03' },
    { itemId: 403, amount: '0.05' },
    { itemId: 404, amount: '0.10' },
    { itemId: 405, amount: '0.20' },
    { itemId: 406, amount: '0.25' },
    { itemId: 407, amount: '0.50' },
    { itemId: 408, amount: '1' },
    { itemId: 409, amount: '2' },
    { itemId: 410, amount: '5' },
  ],
  sell: [
    { itemId: 411, amount: '50' },
    { itemId: 412, amount: '100' },
    { itemId: 413, amount: '250' },
    { itemId: 414, amount: '500' },
    { itemId: 415, amount: '1000' },
    { itemId: 416, amount: '2500' },
    { itemId: 417, amount: '5000' },
    { itemId: 418, amount: '10000' },
    { itemId: 419, amount: '25000' },
    { itemId: 420, amount: '50000' },
  ],
};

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
