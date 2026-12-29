// Web: blob: URLs only live as long as the tab, so uploads happen right away (no offline queue on web).
export async function persistForUpload(uri: string, _name?: string): Promise<string> {
  return uri;
}

export async function readBytes(uri: string): Promise<ArrayBuffer> {
  const r = await fetch(uri);
  return r.arrayBuffer();
}

export function discard(uri: string) {
  if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
}
