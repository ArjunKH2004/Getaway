// iOS / Android: Hermes has no WebCrypto; expo-crypto provides a CSPRNG.
import * as Crypto from 'expo-crypto';

export function getRandomValues(arr: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  return Crypto.getRandomValues(arr);
}
