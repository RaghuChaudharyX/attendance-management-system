const Setting = require('../models/Setting');

exports.getSetting = async (key, def) => {
  const s = await Setting.findOne({ key }).lean();
  return s ? s.value : def;
};
exports.setSetting = (key, value) => Setting.updateOne({ key }, { $set: { value } }, { upsert: true });
