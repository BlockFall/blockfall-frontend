// Subset of Flow State's FlowCouncil (GoodBuilders voting) used by the game.
const voteTuple = {
  name: '',
  type: 'tuple[]',
  components: [
    { name: 'recipient', type: 'address' },
    { name: 'amount', type: 'uint96' },
  ],
};

export default [
  {
    type: 'function',
    name: 'voters',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'address' }],
    outputs: [
      { name: 'account', type: 'address' },
      { name: 'votingPower', type: 'uint96' },
    ],
  },
  {
    type: 'function',
    name: 'getVotes',
    stateMutability: 'view',
    inputs: [{ name: '_account', type: 'address' }],
    outputs: [voteTuple],
  },
  {
    type: 'function',
    name: 'vote',
    stateMutability: 'nonpayable',
    inputs: [{ ...voteTuple, name: '_votes' }],
    outputs: [],
  },
];
