import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import { Platform } from 'react-native';

export type SaveImageOutcome = 'saved' | 'cancelled' | 'denied';

/**
 * Expo Go on Android cannot use the media library on SDK 58.
 * In that case the file is written to a folder the user picks (for example
 * Pictures), which the gallery then shows.
 */
const needsFolderPicker =
  Platform.OS === 'android' &&
  (Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo');

let folderUri: string | null = null;

async function saveToPickedFolder(
  localUri: string,
  filename: string,
): Promise<SaveImageOutcome> {
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!folderUri) {
    const result =
      await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(
        FileSystem.StorageAccessFramework.getUriForDirectoryInRoot('Pictures'),
      );
    if (!result.granted || !result.directoryUri) return 'cancelled';
    folderUri = result.directoryUri;
  }
  try {
    const target = await FileSystem.StorageAccessFramework.createFileAsync(
      folderUri,
      filename,
      'image/png',
    );
    await FileSystem.StorageAccessFramework.writeAsStringAsync(target, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return 'saved';
  } catch (error) {
    // The folder access can expire. Clear it so the next try asks again.
    folderUri = null;
    throw error;
  }
}

/**
 * Save a downloaded image to the phone gallery.
 *
 * Returns `'denied'` when the photo permission is refused, `'cancelled'` when
 * the user closes the folder picker, and `'saved'` on success.
 */
export async function saveImageToGallery(
  localUri: string,
  filename: string,
): Promise<SaveImageOutcome> {
  if (needsFolderPicker) {
    return saveToPickedFolder(localUri, filename);
  }
  const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) return 'denied';
  await MediaLibrary.Asset.create(localUri);
  return 'saved';
}
