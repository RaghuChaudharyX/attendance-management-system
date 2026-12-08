import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { loadModels, eyes, getFace } from '../face.js';
import { loadFingerModel, countFingers } from '../fingers.js';
import { loadBlinkModel, meshEar } from '../blink.js';
import { createBlinkDetector } from '../math.js';

const frame = () => new Promise((r) => requestAnimationFrame(r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Get a random challenge from the server -> show N fingers + blink + face match -> mark
export default function LivenessCapture({ sessionId, onDone, onCancel }) {
  const video = useRef();
  const alive = useRef(true);
  const runId = useRef(0);
  const useMesh = useRef(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState(null);
  const [ui, setUi] = useState(null);
  const [msg, setMsg] = useState('Loading camera and models...');

  useEffect(() => {
    let stream;
    alive.current = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 480 }, audio: false });
        if (!alive.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = stream;
        await Promise.all([loadModels(), loadFingerModel()]);
        try { await loadBlinkModel(); } catch (e) { useMesh.current = false; console.warn('FaceMesh failed, using face-api fallback:', e); }
        setReady(true);
        setMsg('Ready. Press "Start"');
      } catch (e) { setMsg('Error: ' + e.message); }
    })();
    return () => { alive.current = false; runId.current++; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const start = async () => {
    setBusy(true); setTask(null); setUi(null);
    const me = ++runId.current;
    const running = () => alive.current && me === runId.current;
    try {
      const ch = await api('/challenge', { method: 'POST', body: { sessionId } });
      setTask({ fingers: ch.fingers });
      setMsg('');

      const deadline = Date.now() + ch.expiresInMs - 4000; // keep 4 seconds spare for submitting
      const mesh = useMesh.current;
      const det = createBlinkDetector(mesh ? { closeRatio: 0.75, openRatio: 0.88 } : { closeRatio: 0.85, openRatio: 0.93 });
      const s = { ear: null, base: 0, blinks: 0, faces: 0, fingers: null, stable: 0, eyeFrames: 0 };
      const t0 = Date.now();
      let finishing = false;

      const maybeFinish = async () => {
        if (finishing || !(s.blinks > 0 && s.stable >= 4)) return;
        finishing = true;
        runId.current++;                                  // both loops will stop
        let face = await getFace(video.current);
        for (let i = 0; i < 2 && face.error; i++) face = await getFace(video.current);
        if (face.error) throw new Error(face.error);
        setMsg('Verifying...');
        await api('/attendance/mark', {
          method: 'POST',
          body: { sessionId, challengeId: ch.challengeId, nonce: ch.nonce, fingerCount: s.fingers, blinked: true, descriptor: face.descriptor },
        });
        if (alive.current) onDone();
      };

      const eyeLoop = async () => {            // fast loop: eyes only
        while (running() && !finishing && Date.now() < deadline) {
          const e = mesh ? await meshEar(video.current) : await eyes(video.current);
          s.faces = e.faces;
          if (e.faces === 1) {
            const r = det.push(e.ear);
            s.ear = e.ear; s.base = r.base; s.blinks = r.blinks; s.eyeFrames++;
          }
          await maybeFinish();
          await frame();
        }
      };
      const handLoop = async () => {           // separate loop: fingers
        while (running() && !finishing && Date.now() < deadline) {
          s.fingers = await countFingers(video.current);
          s.stable = s.fingers === ch.fingers ? s.stable + 1 : 0;
          await maybeFinish();
          await sleep(30);
        }
      };

      const ticker = setInterval(() => {
        if (!running()) return;
        const sec = (Date.now() - t0) / 1000;
        setUi({ ...s, fps: Math.round(s.eyeFrames / Math.max(sec, 0.1)), left: Math.max(0, Math.round((deadline - Date.now()) / 1000)) });
      }, 200);

      try { await Promise.all([eyeLoop(), handLoop()]); }
      finally { clearInterval(ticker); }

      if (alive.current && !finishing) setMsg('Time is up. Please try again');
    } catch (e) { setMsg(e.message); }
    if (alive.current) { setBusy(false); setTask(null); }
  };

  return (
    <div>
      <h3>Attendance verify</h3>
      <video ref={video} autoPlay playsInline muted width="320" style={{ transform: 'scaleX(-1)' }} />
      {task && <h2>Show {task.fingers} finger(s) and blink once, slowly</h2>}
      {task && ui && (
        <p>
          Fingers: {ui.fingers ?? '-'} (need {task.fingers}) | Blink: {ui.blinks > 0 ? 'done' : 'pending'} | Time: {ui.left}s
          {ui.faces > 1 && ' | Keep only one face in view'}{ui.faces === 0 && ' | No face detected'}
          <br />
          <small>debug: EAR {ui.ear?.toFixed(2) ?? '-'} / base {ui.base?.toFixed(2)} | {ui.fps} fps | {useMesh.current ? 'mesh' : 'face-api'}</small>
        </p>
      )}
      <p>{msg}</p>
      <button disabled={!ready || busy} onClick={start}>Start</button>{' '}
      <button onClick={onCancel}>Cancel</button>
    </div>
  );
}
