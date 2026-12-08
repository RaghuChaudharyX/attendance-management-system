import { useEffect, useRef, useState } from 'react';
import { loadModels, getFace } from '../face.js';

// opens the camera; on button press it extracts one face descriptor and passes it to onDescriptor(descriptor, setStatus)
export default function FaceCapture({ title, button, onDescriptor, onCancel }) {
  const video = useRef();
  const [status, setStatus] = useState('Loading camera and models...');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stream, dead = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 480 }, audio: false });
        if (dead) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = stream;
        await loadModels();
        setReady(true);
        setStatus('Ready');
      } catch (e) { setStatus('Camera error: ' + e.message); }
    })();
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const capture = async () => {
    setBusy(true);
    try {
      const r = await getFace(video.current);
      if (r.error) setStatus(r.error);
      else { setStatus('Processing...'); await onDescriptor(r.descriptor, setStatus); }
    } catch (e) { setStatus(e.message); }
    setBusy(false);
  };

  return (
    <div>
      <h3>{title}</h3>
      <video ref={video} autoPlay playsInline muted width="320" style={{ transform: 'scaleX(-1)' }} />
      <p>{status}</p>
      <button disabled={!ready || busy} onClick={capture}>{button}</button>{' '}
      <button onClick={onCancel}>Cancel</button>
    </div>
  );
}
