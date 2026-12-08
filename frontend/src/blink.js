import { ear } from './math.js';

// MediaPipe Face Mesh (self-hosted): very accurate eye points, better than face-api for blinks
let meshP;
let pending = null;

function loadMesh() {
  if (!window.FaceMesh) return Promise.reject(new Error('FaceMesh library failed to load'));
  meshP ||= (async () => {
    const m = new window.FaceMesh({ locateFile: (f) => `/mediapipe/face_mesh/${f}` });
    m.setOptions({ maxNumFaces: 2, refineLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    m.onResults((r) => pending?.(r.multiFaceLandmarks || []));
    await m.initialize();
    return m;
  })();
  return meshP;
}

export const loadBlinkModel = loadMesh;

const LEFT = [33, 160, 158, 133, 153, 144];
const RIGHT = [362, 385, 387, 263, 373, 380];

// -> { faces, ear }
export async function meshEar(video) {
  const m = await loadMesh();
  return new Promise((resolve) => {
    pending = (faces) => {
      if (faces.length !== 1) return resolve({ faces: faces.length });
      const lm = faces[0], w = video.videoWidth, h = video.videoHeight;
      const P = (i) => ({ x: lm[i].x * w, y: lm[i].y * h });
      resolve({ faces: 1, ear: (ear(LEFT.map(P)) + ear(RIGHT.map(P))) / 2 });
    };
    m.send({ image: video }).catch(() => resolve({ faces: 0 }));
    setTimeout(() => resolve({ faces: 0 }), 1500);
  });
}
