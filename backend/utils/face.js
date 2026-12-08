// A face-api.js descriptor is 128 numbers. A match is the euclidean distance (lower = more similar)
const valid = (d) => Array.isArray(d) && d.length === 128 && d.every((n) => typeof n === 'number' && Number.isFinite(n));
const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
const minDistance = (probe, samples) => Math.min(...samples.map((s) => dist(probe, Array.from(s))));

module.exports = { valid, dist, minDistance };
