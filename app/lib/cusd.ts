// cUSD (Celo Dollar) ERC-20 contract config

export const CUSD_ADDRESS = {
  alfajores: "0x874069Fa1Eb16D44d622F2e0Ca25eeA172369bC1" as `0x${string}`,
  mainnet:   "0x765DE816845861e75A25fCA122bb6898B8B1282a" as `0x${string}`,
} as const;

// Use alfajores for now; switch to mainnet when ready
export const CUSD_CONTRACT = CUSD_ADDRESS.alfajores;

// Wager: 0.1 cUSD (18 decimals)
export const WAGER_AMOUNT = 100_000_000_000_000_000n; // 0.1 cUSD in wei
// Payout to winner: 0.18 cUSD (house takes 10%)
export const PAYOUT_AMOUNT = 180_000_000_000_000_000n; // 0.18 cUSD in wei

// Minimal ERC-20 ABI — only what we need
export const ERC20_ABI = [
  {
    name: "transfer",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to",    type: "address" },
      { name: "value", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;
