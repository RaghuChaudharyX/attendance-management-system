const User = require('../models/User');
const { getSetting } = require('../services/settings');

const OK = /^[a-zA-Z0-9-]{8,64}$/;
const NOT_MINE = 'This is not your registered device. Ask your teacher to reset your device';
const TAKEN = 'This device is registered to another student';

// When "Device binding" is OFF in the admin panel, no device check is done (for demos)
const bindingOn = () => getSetting('deviceBinding', true);

// returns an error message or null. The user document must include deviceId.
exports.verifyDevice = async (user, deviceId) => {
  if (!(await bindingOn())) return null;
  if (!OK.test(deviceId || '')) return 'Device ID not found';
  if (user.deviceId) return user.deviceId === deviceId ? null : NOT_MINE;
  const other = await User.exists({ deviceId, _id: { $ne: user._id } });
  return other ? TAKEN : null;
};

// bind the device to the student the first time (AFTER face/liveness passed). Returns an error message or null.
exports.bindDevice = async (userId, deviceId) => {
  if (!(await bindingOn())) return null;
  try {
    await User.updateOne({ _id: userId, deviceId: { $exists: false } }, { $set: { deviceId } });
    return null;
  } catch (e) {
    if (e.code === 11000) return TAKEN;
    throw e;
  }
};
