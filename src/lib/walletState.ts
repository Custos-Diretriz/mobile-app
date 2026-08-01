/**
 * Non-React holder for the connected wallet address.
 *
 * The upload pipeline (secureEvidence) and the native hidden-recorder callback
 * run outside React, so they can't call the Privy hooks. The WalletProvider
 * keeps this in sync with the embedded wallet, and those code paths read it to
 * attribute new evidence to the logged-in wallet (falling back to guest/null).
 */
let currentAddress: string | null = null;

export const walletState = {
  getAddress(): string | null {
    return currentAddress;
  },
  setAddress(address: string | null) {
    currentAddress = address;
  },
};
