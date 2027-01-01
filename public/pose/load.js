import { FilesetResolver, ImageClassifier, PoseLandmarker } from './vision_bundle.mjs';
window.formCoachVision = { FilesetResolver, ImageClassifier, PoseLandmarker };
window.dispatchEvent(new Event('form-coach-vision'));
