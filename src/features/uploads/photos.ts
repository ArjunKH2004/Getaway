/**
 * Pick / capture and prepare photos. Re-encoding with image-manipulator drops EXIF metadata,
 * including GPS location (DPDP + spec: location stripped by default).
 */
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export interface PreparedPhoto {
  uri: string;
  width: number;
  height: number;
}

/** Shrinks the longer side to maxSide (never upscales) and re-encodes as JPEG without metadata. */
export async function compress(uri: string, size: { width?: number; height?: number } = {}, maxSide = 2048, quality = 0.75): Promise<PreparedPhoto> {
  const ctx = ImageManipulator.ImageManipulator.manipulate(uri);
  const w = size.width ?? 0;
  const h = size.height ?? 0;
  if (w >= h && w > maxSide) ctx.resize({ width: maxSide });
  else if (h > w && h > maxSide) ctx.resize({ height: maxSide });
  else if (!w && !h) ctx.resize({ width: maxSide });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: quality, format: ImageManipulator.SaveFormat.JPEG });
  return { uri: out.uri, width: out.width, height: out.height };
}

export async function pickPhotos(opts: { multiple?: boolean; camera?: boolean } = {}): Promise<ImagePicker.ImagePickerAsset[]> {
  if (opts.camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return [];
    const r = await ImagePicker.launchCameraAsync({ quality: 1, exif: false });
    return r.canceled ? [] : r.assets;
  }
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: !!opts.multiple,
    selectionLimit: opts.multiple ? 30 : 1,
    quality: 1,
    exif: false,
  });
  return r.canceled ? [] : r.assets;
}
