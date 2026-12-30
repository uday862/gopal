const mongoose = require('mongoose');
const { GAMES, LEVELS } = require('../config/games');

const scoreSchema = new mongoose.Schema({
  game: {
    type: String,
    required: true,
    enum: GAMES.map((g) => g.id),
    index: true,
  },
  level: {
    type: String,
    required: true,
    enum: LEVELS,
    default: 'easy',
  },
  stars: {
    type: Number,
    required: true,
    min: 0,
    max: 3,
  },
  points: {
    type: Number,
    default: 0,
    min: 0,
  },
  date: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

scoreSchema.index({ game: 1, level: 1 });

module.exports = mongoose.model('Score', scoreSchema);
