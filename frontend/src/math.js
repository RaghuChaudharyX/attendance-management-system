// Pure helper functions (can be tested without a browser)
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// MediaPipe hand landmarks (21 points) -> number of raised fingers (0-5). Works for a rotated hand too.
export function fingerCount(lm) {
  let n = 0;
  // index, middle, ring, pinky: the tip is farther from the wrist than the PIP joint -> finger is up
  for (const [pip, tip] of [[6, 8], [10, 12], [14, 16], [18, 20]]) {
    if (d(lm[0], lm[tip]) > d(lm[0], lm[pip]) * 1.15) n++;
  }
  // thumb: the tip is farther from the pinky base (17) than the thumb IP joint (3) -> thumb is out
  if (d(lm[17], lm[4]) > d(lm[17], lm[3]) * 1.15) n++;
  return n;
}

// Eye Aspect Ratio from 6 eye landmarks (face-api 36-41 or 42-47). Lower = eye closed
export const ear = (p) => (d(p[1], p[5]) + d(p[2], p[4])) / (2 * d(p[0], p[3]));

// Blink detector: treats the upper level of the last ~45 samples (open eye) as the baseline.
// EAR dropped below baseline*closeRatio and then rose above baseline*openRatio = one blink.
export function createBlinkDetector({ closeRatio = 0.75, openRatio = 0.88, windowSize = 45, minSamples = 8 } = {}) {
  const hist = [];
  let closed = false;
  let blinks = 0;
  let base = 0;
  return {
    push(e) {
      hist.push(e);
      if (hist.length > windowSize) hist.shift();
      if (hist.length >= minSamples) {
        const s = [...hist].sort((a, b) => a - b);
        base = s[Math.floor(s.length * 0.8)];          // 80th percentile = open eye
        if (!closed && e < base * closeRatio) closed = true;
        else if (closed && e > base * openRatio) { closed = false; blinks++; }
      }
      return { blinks, base, closed };
    },
  };
}
