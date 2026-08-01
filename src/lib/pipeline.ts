import AsyncStorage from "@react-native-async-storage/async-storage";
import { getChain } from "./chains";
import { pinFileToIPFS } from "./ipfs";
import { saveEvidence } from "./evidence";
import { walletState } from "./walletState";

const QUEUE_KEY = "custos.pendingUploads";
const HISTORY_KEY = "custos.localHistory";

export interface PendingUpload {
  id: string;
  uri: string;
  name: string;
  mimeType: string;
  chainKey: string;
  userAddress: string | null;
  reason?: string;
  createdAt: number;
}

export interface HistoryItem {
  id: string;
  name: string;
  ipfsHash: string;
  txHash?: string;
  chainKey: string;
  hidden: boolean;
  createdAt: number;
}

async function readList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

async function writeList<T>(key: string, list: T[]) {
  await AsyncStorage.setItem(key, JSON.stringify(list));
}

export const getHistory = () => readList<HistoryItem>(HISTORY_KEY);
export const getPending = () => readList<PendingUpload>(QUEUE_KEY);

/** Drop a queued upload without retrying it (user discards the local clip). */
export async function removePending(id: string) {
  await dequeue(id);
}

async function addHistory(item: HistoryItem) {
  const list = await getHistory();
  list.unshift(item);
  await writeList(HISTORY_KEY, list.slice(0, 200));
}

async function enqueue(item: PendingUpload) {
  const list = await getPending();
  list.push(item);
  await writeList(QUEUE_KEY, list);
}

async function dequeue(id: string) {
  const list = (await getPending()).filter((p) => p.id !== id);
  await writeList(QUEUE_KEY, list);
}

/**
 * The single evidence path used by both the in-app recorder and the native
 * hidden recorder: pin to IPFS, anchor on-chain, record locally. Anything
 * that fails is queued and retried later by flushPending().
 */
export async function secureEvidence(input: {
  uri: string;
  name: string;
  mimeType: string;
  chainKey?: string;
  userAddress?: string | null;
  hidden?: boolean;
  reason?: string;
}): Promise<{ ipfsHash: string; txHash?: string }> {
  const chain = getChain(input.chainKey);
  const id = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // When the caller didn't specify (live recorder / hidden recorder), attribute
  // to the currently logged-in wallet. An explicit null means "guest" and is
  // preserved (e.g. queued items retain their original attribution).
  const userAddress =
    input.userAddress === undefined ? walletState.getAddress() : input.userAddress;

  try {
    const ipfsHash = await pinFileToIPFS(input.uri, input.name, input.mimeType);
    const result = await saveEvidence({
      chain,
      fileHash: ipfsHash,
      userAddress,
    });
    await addHistory({
      id,
      name: input.name,
      ipfsHash,
      txHash: result.txHash,
      chainKey: chain.key,
      hidden: !!input.hidden,
      createdAt: Date.now(),
    });
    return { ipfsHash, txHash: result.txHash };
  } catch (e) {
    // Keep the local file + queue for retry — nothing is lost.
    await enqueue({
      id,
      uri: input.uri,
      name: input.name,
      mimeType: input.mimeType,
      chainKey: chain.key,
      userAddress: userAddress ?? null,
      reason: input.reason,
      createdAt: Date.now(),
    });
    throw e;
  }
}

/** Retry a single queued upload. Returns true if it succeeded and was removed. */
export async function retryPending(id: string): Promise<boolean> {
  const p = (await getPending()).find((x) => x.id === id);
  if (!p) return false;
  // Remove first: secureEvidence re-queues itself on failure, so dequeuing up
  // front keeps exactly one copy instead of accumulating duplicates.
  await dequeue(p.id);
  try {
    await secureEvidence(p);
    return true;
  } catch {
    return false;
  }
}

/** Retry every queued upload. Safe to call on app launch and on reconnect. */
export async function flushPending(): Promise<number> {
  const pending = await getPending();
  let recovered = 0;
  for (const p of pending) {
    // Dequeue before retrying so a failed attempt re-queues a single copy.
    await dequeue(p.id);
    try {
      await secureEvidence(p);
      recovered += 1;
    } catch {
      // secureEvidence has re-queued it for the next attempt.
    }
  }
  return recovered;
}
