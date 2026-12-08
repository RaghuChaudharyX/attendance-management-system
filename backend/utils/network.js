// ALLOWED_IP_PREFIXES=10.9.51.,192.168.1.   (empty = check disabled)
// For testing from the laptop you can also add 127.0.0.1,::1.
exports.NETWORK_MSG = 'Connect to the college WiFi and try again';

exports.ipAllowed = (req) => {
  const list = (process.env.ALLOWED_IP_PREFIXES || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) return true;
  const ip = (req.ip || '').replace('::ffff:', '');
  return list.some((p) => ip.startsWith(p));
};
