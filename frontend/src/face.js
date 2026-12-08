import * as faceapi from '@vladmandic/face-api';
import { ear } from './math.js';

let ready;
export function loadModels() {
  ready ||= Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
    faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
    faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
  ]);
  return ready;
}

// extract exactly one face from the video -> { descriptor } or { error }
export async function getFace(video) {
  const faces = await faceapi
    .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors();
  if (faces.length === 0) return { error: 'No face found. Face the camera in good light' };
  if (faces.length > 1) return { error: 'More than one face is visible' };
  return { descriptor: Array.from(faces[0].descriptor) };
}

// for blink detection: one face + the eye aspect ratio (every frame, no descriptor, fast)
export async function eyes(video) {
  const faces = await faceapi
    .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
    .withFaceLandmarks();
  if (faces.length !== 1) return { faces: faces.length };
  const p = faces[0].landmarks.positions;
  return { faces: 1, ear: (ear(p.slice(36, 42)) + ear(p.slice(42, 48))) / 2 };
}
