require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');

const scoreRoutes = require('./routes/scores');
const settingsRoutes = require('./routes/settings');
const photoRoutes = require('./routes/photo');
const Settings = require('./models/Settings');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'blob:', 'data:'],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"],
      },
    },
  })
);

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin) || /\.vercel\.app$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS origin not allowed'));
    },
  })
);

app.use(express.json({ limit: '100kb' }));

let mongoPromise = null;
async function ensureMongo() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set');
  }
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!mongoPromise) {
    mongoPromise = mongoose.connect(process.env.MONGODB_URI).then(async (conn) => {
      const existing = await Settings.findOne({ key: 'default' });
      if (!existing) {
        await Settings.create({
          key: 'default',
          difficulty: 'easy',
          soundOn: true,
          heroName: process.env.HERO_NAME || 'Gopal',
          heroAge: Number(process.env.HERO_AGE) || 5,
        });
      }
      return conn;
    });
  }
  return mongoPromise;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mongoReady: mongoose.connection.readyState === 1 });
});

app.use('/api', async (_req, res, next) => {
  try {
    await ensureMongo();
    return next();
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    return res.status(503).json({ error: 'Database unavailable.' });
  }
});

// Direct open routes
app.use('/api/hero-photo', photoRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api', scoreRoutes);

app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.use((err, _req, res, _next) => {
  console.error('API Error:', err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong on the server.' : err.message,
  });
});

if (require.main === module) {
  ensureMongo()
    .then(() => {
      console.log('Connected to MongoDB.');
      app.listen(PORT, () => {
        console.log(`Game World API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

module.exports = app;
