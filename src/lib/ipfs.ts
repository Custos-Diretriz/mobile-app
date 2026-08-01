import { File, UploadType } from "expo-file-system";
import { CONFIG } from "./config";

/**
 * Pin a local file (video or photo) to IPFS via Pinata.
 * `uri` is a local file:// path from expo-camera / the native recorder.
 *
 * Uses expo-file-system's native `File.upload()` multipart request instead of
 * `fetch(FormData)`. On React Native's New Architecture (SDK 57 / RN 0.86) a
 * `{ uri, name, type }` FormData file part throws "Unsupported FormDataPart
 * implementation"; the native uploader streams the file directly and avoids it.
 */
export async function pinFileToIPFS(
  uri: string,
  name: string,
  mimeType: string
): Promise<string> {
  if (!CONFIG.PINATA_JWT) {
    throw new Error(
      "Missing EXPO_PUBLIC_PINATA_JWT — set it in .env before uploading."
    );
  }

  const file = new File(uri);
  if (!file.exists) {
    throw new Error(`Evidence file no longer exists on device: ${uri}`);
  }

  const result = await file.upload(CONFIG.PINATA_PIN_URL, {
    uploadType: UploadType.MULTIPART,
    fieldName: "file",
    mimeType,
    headers: { Authorization: `Bearer ${CONFIG.PINATA_JWT}` },
    parameters: {
      pinataMetadata: JSON.stringify({ name, keyvalues: { app: "custos-mobile" } }),
      pinataOptions: JSON.stringify({ cidVersion: 1 }),
    },
  });

  if (result.status < 200 || result.status >= 300) {
    throw new Error(`IPFS upload failed: ${result.status} ${result.body}`);
  }

  const data = JSON.parse(result.body);
  return data.IpfsHash as string;
}
