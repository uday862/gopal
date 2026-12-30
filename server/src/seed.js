require('dotenv').config();
const mongoose = require('mongoose');
const Settings = require('./models/Settings');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const existing = await Settings.findOne({ key: 'default' });
    if (!existing) {
      await Settings.create({
        key: 'default',
        difficulty: 'easy',
        soundOn: true,
        heroName: process.env.HERO_NAME || 'Gopal',
        heroAge: Number(process.env.HERO_AGE) || 5,
      });
      console.log('Seeded default settings.');
    } else {
      console.log('Default settings already exist.');
    }
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
})();
