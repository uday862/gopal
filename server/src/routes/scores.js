const express = require('express');
const Score = require('../models/Score');
const { GAMES, GAME_IDS, LEVEL_SET, LEVELS } = require('../config/games');

const router = express.Router();

// POST /api/scores
router.post('/scores', async (req, res, next) => {
  try {
    const { game, level, stars, points } = req.body || {};

    if (!GAME_IDS.has(game)) {
      return res.status(400).json({ error: 'Invalid game identifier.' });
    }
    if (!LEVEL_SET.has(level)) {
      return res.status(400).json({ error: 'Invalid difficulty level.' });
    }
    const cleanStars = Number(stars);
    if (!Number.isInteger(cleanStars) || cleanStars < 0 || cleanStars > 3) {
      return res.status(400).json({ error: 'Stars must be an integer between 0 and 3.' });
    }
    const cleanPoints = Number.isFinite(Number(points)) && Number(points) >= 0
      ? Math.round(Number(points))
      : 0;

    const saved = await Score.create({
      game,
      level,
      stars: cleanStars,
      points: cleanPoints,
      date: new Date(),
    });

    const bestForGame = await Score.aggregate([
      { $match: { game } },
      {
        $group: {
          _id: null,
          bestStars: { $max: '$stars' },
          bestPoints: { $max: '$points' },
          plays: { $sum: 1 },
        },
      },
    ]);

    return res.status(201).json({
      score: {
        id: saved._id.toString(),
        game: saved.game,
        level: saved.level,
        stars: saved.stars,
        points: saved.points,
        date: saved.date,
      },
      best: bestForGame[0] || { bestStars: cleanStars, bestPoints: cleanPoints, plays: 1 },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/scores/best
router.get('/scores/best', async (_req, res, next) => {
  try {
    const rows = await Score.aggregate([
      {
        $group: {
          _id: { game: '$game', level: '$level' },
          bestStars: { $max: '$stars' },
          bestPoints: { $max: '$points' },
          plays: { $sum: 1 },
          lastPlayed: { $max: '$date' },
        },
      },
    ]);

    const bestMap = {};
    for (const game of GAMES) {
      bestMap[game.id] = {
        game: game.id,
        title: game.title,
        bestStars: 0,
        bestPoints: 0,
        plays: 0,
        lastPlayed: null,
        byLevel: {
          easy: { bestStars: 0, bestPoints: 0, plays: 0 },
          medium: { bestStars: 0, bestPoints: 0, plays: 0 },
          hard: { bestStars: 0, bestPoints: 0, plays: 0 },
        },
      };
    }

    for (const row of rows) {
      const entry = bestMap[row._id.game];
      if (!entry) continue;
      entry.plays += row.plays;
      entry.bestStars = Math.max(entry.bestStars, row.bestStars);
      entry.bestPoints = Math.max(entry.bestPoints, row.bestPoints);
      if (!entry.lastPlayed || row.lastPlayed > entry.lastPlayed) {
        entry.lastPlayed = row.lastPlayed;
      }
      if (LEVEL_SET.has(row._id.level)) {
        entry.byLevel[row._id.level] = {
          bestStars: row.bestStars,
          bestPoints: row.bestPoints,
          plays: row.plays,
        };
      }
    }

    return res.json({ best: bestMap });
  } catch (err) {
    return next(err);
  }
});

// GET /api/progress
router.get('/progress', async (_req, res, next) => {
  try {
    const [grouped, recent] = await Promise.all([
      Score.aggregate([
        {
          $group: {
            _id: { game: '$game', level: '$level' },
            bestStars: { $max: '$stars' },
            bestPoints: { $max: '$points' },
            totalStarsEarned: { $sum: '$stars' },
            plays: { $sum: 1 },
            lastPlayed: { $max: '$date' },
          },
        },
      ]),
      Score.find({})
        .sort({ date: -1 })
        .limit(20)
        .select('game level stars points date -_id'),
    ]);

    const perGame = GAMES.map((g) => ({
      game: g.id,
      title: g.title,
      order: g.order,
      plays: 0,
      bestStars: 0,
      bestPoints: 0,
      totalStarsEarned: 0,
      lastPlayed: null,
      byLevel: Object.fromEntries(
        LEVELS.map((lvl) => [lvl, { bestStars: 0, bestPoints: 0, plays: 0 }])
      ),
    }));

    const byId = Object.fromEntries(perGame.map((g) => [g.game, g]));

    for (const row of grouped) {
      const target = byId[row._id.game];
      if (!target) continue;
      target.plays += row.plays;
      target.totalStarsEarned += row.totalStarsEarned;
      target.bestStars = Math.max(target.bestStars, row.bestStars);
      target.bestPoints = Math.max(target.bestPoints, row.bestPoints);
      if (!target.lastPlayed || row.lastPlayed > target.lastPlayed) {
        target.lastPlayed = row.lastPlayed;
      }
      if (LEVEL_SET.has(row._id.level)) {
        target.byLevel[row._id.level] = {
          bestStars: row.bestStars,
          bestPoints: row.bestPoints,
          plays: row.plays,
        };
      }
    }

    const totalGamesPlayed = perGame.reduce((sum, g) => sum + g.plays, 0);
    const totalBestStars = perGame.reduce((sum, g) => sum + g.bestStars, 0);
    const totalStarsEarned = perGame.reduce((sum, g) => sum + g.totalStarsEarned, 0);
    const maxBestStars = GAMES.length * 3;
    const gamesTried = perGame.filter((g) => g.plays > 0).length;

    return res.json({
      summary: {
        totalGamesPlayed,
        totalBestStars,
        maxBestStars,
        totalStarsEarned,
        gamesTried,
        totalGames: GAMES.length,
      },
      games: perGame,
      recent,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
