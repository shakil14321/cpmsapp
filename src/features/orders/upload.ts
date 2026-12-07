import type { ImagePickerAsset } from 'expo-image-picker';

import type { UploadFile } from './types';

function extensionOf(value: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(value);
  return match?.[1]?.toLowerCase() ?? 'jpg';
}

function mimeFor(extension: string): string {
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  return 'image/jpeg';
}

/** Convert a picked asset into the multipart file part the backend expects. */
export function toUploadFile(asset: ImagePickerAsset): UploadFile {
  const name =
    asset.fileName ?? `order-card-${Date.now()}.${extensionOf(asset.uri)}`;
  const type = asset.mimeType ?? mimeFor(extensionOf(name));
  // iOS returns `ph://` URIs from some providers; the picker's cached copy is
  // what can actually be uploaded.
  return { uri: asset.uri, name, type };
}
