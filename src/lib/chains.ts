/**
 * Chain registry — ported from the Custos dapp (src/lib/chains.js).
 * Only EVM chains are used for on-chain reads in the mobile app; Starknet
 * anchoring is delegated to the hosted API when selected.
 */
export const CHAIN_TYPES = {
  EVM: "evm",
  STARKNET: "starknet",
} as const;

export type ChainType = (typeof CHAIN_TYPES)[keyof typeof CHAIN_TYPES];

export interface Chain {
  key: string;
  type: ChainType;
  name: string;
  chainId?: number;
  chainIdHex?: string;
  rpcUrl?: string;
  explorer: string;
  contractAddress: string;
  agreementAddress?: string;
}

export const CHAINS: Record<string, Chain> = {
  celosepolia: {
    key: "celosepolia",
    type: CHAIN_TYPES.EVM,
    name: "Celo Sepolia",
    chainId: 11142220,
    chainIdHex: "0xaa044c",
    rpcUrl: "https://forno.celo-sepolia.celo-testnet.org",
    explorer: "https://celo-sepolia.blockscout.com",
    contractAddress: "0xD1059539a04Df897C226C8952d976202fb70E3B0",
    agreementAddress: "0xCBD5CDfAe27C4140c0b69B35E56BdD7672839B1F",
  },
  starknet: {
    key: "starknet",
    type: CHAIN_TYPES.STARKNET,
    name: "Starknet",
    explorer: "https://starkscan.co",
    contractAddress:
      "0x020bd5ec01c672e69e3ca74df376620a6be8a2b104ab70a9f0885be00dd38fb9",
  },
};

export const DEFAULT_CHAIN_KEY = "celosepolia";
export const DEFAULT_CHAIN = CHAINS[DEFAULT_CHAIN_KEY];

export const availableChains = () =>
  Object.values(CHAINS).filter((c) => !!c.contractAddress);

export const getChain = (key?: string) =>
  (key && CHAINS[key]) || DEFAULT_CHAIN;

export const txUrl = (chain: Chain, hash: string) =>
  chain?.explorer ? `${chain.explorer}/tx/${hash}` : null;

/** Human-readable ABI for the CrimeRecord contract (ethers v6). */
export const CRIME_RECORD_ABI = [
  "function storeEvidence(string fileHash, string contentHash, address user) external",
  "function getEvidencePaginated(address user, uint256 offset, uint256 limit) view returns (tuple(string fileHash, string contentHash, uint256 timestamp)[] page, uint256 total)",
  "function getEvidenceCount(address user) view returns (uint256)",
  "function getAllEvidencePaginated(uint256 offset, uint256 limit) view returns (tuple(address user, string fileHash, string contentHash, uint256 timestamp, bool isGuest)[] page, uint256 total)",
  "function recorder() view returns (address)",
];
