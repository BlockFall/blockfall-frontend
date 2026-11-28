// GoodDollar Identity: getWhitelistedRoot returns the face-verified identity a
// wallet belongs to (the wallet itself, or the root it is connected to), or the
// zero address when it has none or the verification expired.
export default [
  {
    type: 'function',
    name: 'getWhitelistedRoot',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: 'whitelisted', type: 'address' }],
  },
];
