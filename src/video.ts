import * as ImagePicker from 'expo-image-picker';

export async function pickVideo(from: 'camera' | 'library', seconds: number): Promise<string | null> {
  if (from === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Camera access is off. Turn it on in Settings, or choose a video from Photos.');
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'], videoMaxDuration: seconds, allowsEditing: false,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
  };
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return r.canceled ? null : r.assets[0].uri;
}
