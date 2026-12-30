const express = require('express');
const Settings = require('../models/Settings');
const { LEVEL_SET } = require('../config/games');

const router = express.Router();

function serialize(doc) {
  return {
    difficulty: doc.difficulty,
    soundOn: doc.soundOn,
    heroName: doc.heroName,
    heroAge: doc.heroAge,
    updatedAt: doc.updatedAt,
  };
}

// GET /api/settings
router.get('/', async (_req, res, next) => {
  try {
    let settings = await Settings.findOne({ key: 'default' });
    if (!settings) {
      settings = await Settings.create({ key: 'default' });
    }
    return res.json({ settings: serialize(settings) });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/settings
router.put('/', async (req, res, next) => {
  try {
    const update = {};
    if (req.body?.difficulty !== undefined) {
      if (!LEVEL_SET.has(req.body.difficulty)) {
        return res.status(400).json({ error: 'Difficulty must be easy, medium, or hard.' });
      }
      update.difficulty = req.body.difficulty;
    }
    if (req.body?.soundOn !== undefined) {
      if (typeof req.body.soundOn !== 'boolean') {
        return res.status(400).json({ error: 'soundOn must be a boolean.' });
      }
      update.soundOn = req.body.soundOn;
    }
    if (req.body?.heroName !== undefined) {
      const name = typeof req.body.heroName === 'string' ? req.body.heroName.trim() : '';
      if (!name || name.length > 30) {
        return res.status(400).json({ error: 'Hero name must be 1 to 30 characters.' });
      }
      update.heroName = name;
    }
    if (req.body?.heroAge !== undefined) {
      const age = Number(req.body.heroAge);
      if (!Number.isInteger(age) || age < 1 || age > 18) {
        return res.status(400).json({ error: 'Hero age must be a whole number between 1 and 18.' });
      }
      update.heroAge = age;
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'default' },
      { $set: update, $setOnInsert: { key: 'default' } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return res.json({ settings: serialize(settings) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
