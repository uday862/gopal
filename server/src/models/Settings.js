const mongoose = require('mongoose');
const { LEVELS } = require('../config/games');

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    difficulty: {
      type: String,
      enum: LEVELS,
      default: 'easy',
    },
    soundOn: {
      type: Boolean,
      default: true,
    },
    heroName: {
      type: String,
      trim: true,
      maxlength: 30,
      default: () => process.env.HERO_NAME || 'Gopal',
    },
    heroAge: {
      type: Number,
      min: 1,
      max: 18,
      default: () => {
        const parsed = Number(process.env.HERO_AGE);
        return Number.isFinite(parsed) && parsed >= 1 && parsed <= 18 ? parsed : 5;
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
