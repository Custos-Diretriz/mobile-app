import { Contract, JsonRpcProvider } from "ethers";
import { CONFIG } from "./config";
import { Chain, CRIME_RECORD_ABI, getChain } from "./chains";

export interface EvidenceRecord {
  user: string;
  fileHash: string;
  contentHash: string;
  timestamp: number; // ms
  isGuest: boolean;
}

/**
 * Anchor an IPFS hash on-chain by delegating to the hosted dapp's guest-save
 * endpoint. The server signs the tx with the guest recorder key, so the
 * device never needs a funded wallet. Pass `userAddress` to attribute the
 * record to a connected wallet, or null for an anonymous guest record.
 */
export async function saveEvidence(params: {
  chain: Chain;
  fileHash: string;
  contentHash?: string;
  userAddress?: string | null;
}): Promise<{ txHash?: string; user?: string; isGuest?: boolean; queued?: boolean }> {
  const { chain, fileHash, contentHash, userAddress } = params;

  const res = await fetch(`${CONFIG.API_BASE_URL}/api/guest-save`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileHash,
      contentHash: contentHash || "",
      chainKey: chain.key,
      userAddress: userAddress || null,
    }),
  });

  // 202 = pinned + queued for anchoring server-side — treat as success.
  if (res.status === 202) return { ...(await res.json()), queued: true };

  if (!res.ok) {
    const err = await res.json().catch(() => ({} as any));
    throw new Error(err.error || `Onchain save failed (${res.status})`);
  }
  return res.json();
}

/** Read a wallet/guest bucket's evidence directly from an EVM chain. */
export async function getEvidence(params: {
  chainKey?: string;
  userAddress?: string | null;
  pageSize?: number;
}): Promise<EvidenceRecord[]> {
  const chain = getChain(params.chainKey);
  if (!chain.rpcUrl) return []; // non-EVM reads not supported client-side

  const provider = new JsonRpcProvider(chain.rpcUrl);
  const contract = new Contract(chain.contractAddress, CRIME_RECORD_ABI, provider);

  const target = params.userAddress || (await contract.recorder());
  const isGuestBucket = !params.userAddress;
  const pageSize = params.pageSize ?? 100;

  const out: EvidenceRecord[] = [];
  let offset = 0;
  let total = Infinity;

  while (offset < total) {
    const [page, tot] = await contract.getEvidencePaginated(target, offset, pageSize);
    total = Number(tot);
    if (!page.length) break;
    for (const r of page) {
      out.push({
        user: target,
        fileHash: r.fileHash,
        contentHash: r.contentHash,
        timestamp: Number(r.timestamp) * 1000,
        isGuest: isGuestBucket,
      });
    }
    offset += page.length;
  }
  return out.sort((a, b) => b.timestamp - a.timestamp);
}
