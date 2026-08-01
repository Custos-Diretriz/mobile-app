/**
 * Runtime configuration.
 *
 * The mobile app reuses the Custos dapp's hosted backend rather than
 * reimplementing server-side guest signing. Evidence is uploaded to IPFS
 * (Pinata) directly, then the IPFS hash is anchored on-chain by POSTing to
 * the dapp's /api/guest-save endpoint (which signs as the guest recorder).
 *
 * Override any of these via a .env file (see .env.example). All values are
 * public-safe (the Pinata JWT is already exposed as NEXT_PUBLIC in the dapp).
 */
export const CONFIG = {
  // Hosted Custos dapp — provides /api/guest-save and other server routes.
  API_BASE_URL:
    process.env.EXPO_PUBLIC_API_BASE_URL || "https://www.custosdiretriz.com",

  // The web app the mobile shell embeds in a WebView. Defaults to the dapp.
  WEB_URL:
    process.env.EXPO_PUBLIC_WEB_URL ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    "https://www.custosdiretriz.com",

  // Pinata JWT used to pin evidence to IPFS from the device.
  PINATA_JWT: process.env.EXPO_PUBLIC_PINATA_JWT || "",
  PINATA_PIN_URL: "https://api.pinata.cloud/pinning/pinFileToIPFS",

  // Public gateway for reading pinned evidence back.
  IPFS_GATEWAY:
    process.env.EXPO_PUBLIC_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs",
} as const;

export const ipfsUrl = (hash: string) =>
  `${CONFIG.IPFS_GATEWAY}/${hash.replace(/^ipfs:\/\//, "")}`;
