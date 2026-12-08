// Use: node create-admin.js admin@college.com mypassword "Admin Name"
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

(async () => {
  const [email, password, name = 'Admin'] = process.argv.slice(2);
  if (!email || !password) { console.log('Use: node create-admin.js email password ["Name"]'); process.exit(1); }
  await mongoose.connect(process.env.MONGO_URI);
  const u = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $set: { name, role: 'admin', passwordHash: await bcrypt.hash(password, 10) } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log('Admin ready:', u.email);
  process.exit(0);
})();
