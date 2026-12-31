import { NativeModule, requireOptionalNativeModule } from 'expo';
import { RawClip } from '../../src/engine/types';

declare class PoseAnalyzer extends NativeModule<{ onProgress: (e: { progress: number }) => void }> {
  analyze(uri: string, fps: number, maxSeconds: number): Promise<RawClip>;
  saveStills(uri: string, times: number[], prefix: string): Promise<string[]>;
  cancel(): void;
}
/** Null in Expo Go and on the web, where the Swift code is not included. */
export default requireOptionalNativeModule<PoseAnalyzer>('PoseAnalyzer');
