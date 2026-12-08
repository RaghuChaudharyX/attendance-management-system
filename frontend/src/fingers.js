import { fingerCount } from './math.js';

// MediaPipe Hands: self-hosted from /public/mediapipe/hands (no internet needed)
let handsP;
let pending = null;

function loadHands() {
  if (!window.Hands) return Promise.reject(new Error('Hands library failed to load'));
  handsP ||= (async () => {
    const h = new window.Hands({ locateFile: (f) => `/mediapipe/hands/${f}` });
    h.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: 0.6, minTrackingConfidence: 0.5 });
    h.onResults((r) => pending?.(r.multiHandLandmarks?.[0] || null));
    await h.initialize();
    return h;
  })();
  return handsP;
}

export const loadFingerModel = loadHands;

// counts the raised fingers in a video frame; null if no hand is visible
export async function countFingers(video) {
  const h = await loadHands();
  return new Promise((resolve) => {
    pending = (lm) => resolve(lm ? fingerCount(lm) : null);
    h.send({ image: video }).catch(() => resolve(null));
    setTimeout(() => resolve(null), 1500);
  });
}
