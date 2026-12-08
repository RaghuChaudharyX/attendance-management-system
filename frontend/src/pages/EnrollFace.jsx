import { useRef } from 'react';
import FaceCapture from '../components/FaceCapture.jsx';
import { api } from '../api.js';

const N = 5;

export default function EnrollFace({ onDone, onCancel }) {
  const samples = useRef([]);

  const add = async (descriptor, setStatus) => {
    samples.current.push(descriptor);
    const n = samples.current.length;
    if (n < N) { setStatus(`Sample ${n}/${N} captured. Turn your head slightly and press again`); return; }
    try {
      await api('/face/enroll', { method: 'POST', body: { descriptors: samples.current } });
    } catch (e) { samples.current = []; throw e; }
    onDone();
  };

  return (
    <FaceCapture
      title="Face enrollment (one time only)"
      button="Capture sample"
      onDescriptor={add}
      onCancel={onCancel}
    />
  );
}
