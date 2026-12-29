import { Directory, File, Paths } from 'expo-file-system';

const dir = () => {
  const d = new Directory(Paths.document, 'uploads');
  d.create({ idempotent: true, intermediates: true });
  return d;
};

/** Keep a private copy until it's uploaded (picker/manipulator outputs live in the purgeable cache). */
export async function persistForUpload(uri: string, name: string): Promise<string> {
  const dest = new File(dir(), name);
  if (dest.exists) dest.delete();
  await new File(uri).copy(dest);
  return dest.uri;
}

export async function readBytes(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}

export function discard(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}
