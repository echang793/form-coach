import { FilesetResolver, PoseLandmarker } from './vision_bundle.mjs';
window.formCoachVision = { FilesetResolver, PoseLandmarker };
window.dispatchEvent(new Event('form-coach-vision'));
