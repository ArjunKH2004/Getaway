// Web / Node: use the platform's crypto.getRandomValues.
export function getRandomValues(arr: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(arr);
}
