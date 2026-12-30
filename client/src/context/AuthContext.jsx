import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, fetchHeroPhotoBlob } from '../utils/api';
import { GAMES, LEVELS } from '../config/games';

const AuthContext = createContext(null);

const DEFAULT_SETTINGS = {
  difficulty: 'easy',
  soundOn: true,
  heroName: 'Gopal',
  heroAge: 5,
};

const VARIANTS = ['running', 'bench', 'krishna-close', 'krishna-full'];

export const GAME_PHOTO_MAP = {
  'hill-race': 'running',
  'gopal-flight': 'bench',
  'gate-climber': 'krishna-close',
  'photo-puzzle': 'krishna-full',
  'balloon-pop': 'krishna-close',
  'maths-jump': 'running',
  'memory-match': 'bench',
  'bike-race': 'running',
};

const STATIC_PHOTOS = {
  hero: '/photos/hero.jpg',
  running: '/photos/photo-running.jpg',
  bench: '/photos/photo-bench.jpg',
  'krishna-close': '/photos/photo-krishna-close.jpg',
  'krishna-full': '/photos/photo-krishna-full.jpg',
};

const LS_SETTINGS_KEY = 'gw_settings_v1';
const LS_SCORES_KEY = 'gw_scores_v1';

function readLocalSettings() {
  try {
    const raw = window.localStorage.getItem(LS_SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function writeLocalSettings(next) {
  try {
    window.localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function readLocalScores() {
  try {
    const raw = window.localStorage.getItem(LS_SCORES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalScores(rows) {
  try {
    window.localStorage.setItem(LS_SCORES_KEY, JSON.stringify(rows.slice(-200)));
  } catch {
    // ignore storage errors
  }
}

export function buildBestMapFromRows(rows) {
  const bestMap = {};
  for (const g of GAMES) {
    bestMap[g.id] = {
      game: g.id,
      title: g.title,
      bestStars: 0,
      bestPoints: 0,
      plays: 0,
      lastPlayed: null,
      byLevel: Object.fromEntries(LEVELS.map((l) => [l, { bestStars: 0, bestPoints: 0, plays: 0 }])),
    };
  }
  for (const row of rows) {
    const target = bestMap[row.game];
    if (!target) continue;
    target.plays += 1;
    target.bestStars = Math.max(target.bestStars, row.stars || 0);
    target.bestPoints = Math.max(target.bestPoints, row.points || 0);
    if (!target.lastPlayed || row.date > target.lastPlayed) target.lastPlayed = row.date;
    if (target.byLevel[row.level]) {
      const lv = target.byLevel[row.level];
      lv.plays += 1;
      lv.bestStars = Math.max(lv.bestStars, row.stars || 0);
      lv.bestPoints = Math.max(lv.bestPoints, row.points || 0);
    }
  }
  return bestMap;
}

export function buildLocalProgress() {
  const rows = readLocalScores();
  const map = buildBestMapFromRows(rows);
  const games = GAMES.map((g) => {
    const totalStarsEarned = rows.filter((r) => r.game === g.id).reduce((s, r) => s + (r.stars || 0), 0);
    return {
      ...map[g.id],
      order: g.order,
      totalStarsEarned,
    };
  });
  return {
    summary: {
      totalGamesPlayed: games.reduce((s, g) => s + g.plays, 0),
      totalBestStars: games.reduce((s, g) => s + g.bestStars, 0),
      maxBestStars: GAMES.length * 3,
      totalStarsEarned: games.reduce((s, g) => s + g.totalStarsEarned, 0),
      gamesTried: games.filter((g) => g.plays > 0).length,
      totalGames: GAMES.length,
    },
    games,
    recent: [...rows].reverse().slice(0, 20),
  };
}

function shouldTryApi() {
  if (import.meta.env.VITE_API_URL) return true;
  if (typeof window === 'undefined') return false;
  return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
}

export function AuthProvider({ children }) {
  const [settings, setSettings] = useState(() => readLocalSettings());
  const [bestScores, setBestScores] = useState(() => buildBestMapFromRows(readLocalScores()));
  const [photoUrl, setPhotoUrl] = useState(STATIC_PHOTOS.hero);
  const [photoImage, setPhotoImage] = useState(null);
  const [photos, setPhotos] = useState({
    running: STATIC_PHOTOS.running,
    bench: STATIC_PHOTOS.bench,
    'krishna-close': STATIC_PHOTOS['krishna-close'],
    'krishna-full': STATIC_PHOTOS['krishna-full'],
  });
  const [photoImages, setPhotoImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [apiAvailable, setApiAvailable] = useState(false);

  const loadImageObj = (url) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });

  // Always preload bundled /photos/* first so Vercel works instantly!
  const loadStaticPhotos = useCallback(async () => {
    const heroImg = await loadImageObj(STATIC_PHOTOS.hero);
    if (heroImg) setPhotoImage(heroImg);
    const loadedImgs = {};
    await Promise.all(
      VARIANTS.map(async (v) => {
        const img = await loadImageObj(STATIC_PHOTOS[v]);
        if (img) loadedImgs[v] = img;
      })
    );
    setPhotoImages((prev) => ({ ...loadedImgs, ...prev }));
  }, []);

  const refreshPhoto = useCallback(async () => {
    if (!shouldTryApi()) return;
    try {
      const blob = await fetchHeroPhotoBlob();
      const nextUrl = URL.createObjectURL(blob);
      setPhotoUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      const img = await loadImageObj(nextUrl);
      if (img) setPhotoImage(img);
    } catch {
      // keep bundled static photo
    }

    const nextUrls = {};
    const nextImgs = {};
    await Promise.all(
      VARIANTS.map(async (v) => {
        try {
          const blob = await fetchHeroPhotoBlob(v);
          const url = URL.createObjectURL(blob);
          nextUrls[v] = url;
          const img = await loadImageObj(url);
          if (img) nextImgs[v] = img;
        } catch {
          // keep bundled static photo
        }
      })
    );
    if (Object.keys(nextUrls).length > 0) {
      setPhotos((prev) => {
        Object.values(prev).forEach((u) => {
          if (u && u.startsWith('blob:')) URL.revokeObjectURL(u);
        });
        return { ...prev, ...nextUrls };
      });
      setPhotoImages((prev) => ({ ...prev, ...nextImgs }));
    }
  }, []);

  const refreshBestScores = useCallback(async () => {
    if (!shouldTryApi()) {
      setBestScores(buildBestMapFromRows(readLocalScores()));
      return;
    }
    try {
      const data = await apiRequest('/api/scores/best');
      if (data?.best) setBestScores(data.best);
    } catch {
      setBestScores(buildBestMapFromRows(readLocalScores()));
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await loadStaticPhotos();
      if (shouldTryApi()) {
        try {
          const settingsData = await apiRequest('/api/settings');
          if (active && settingsData?.settings) {
            setSettings(settingsData.settings);
            writeLocalSettings(settingsData.settings);
            setApiAvailable(true);
            await Promise.all([refreshPhoto(), refreshBestScores()]);
          }
        } catch {
          if (active) setApiAvailable(false);
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadStaticPhotos, refreshPhoto, refreshBestScores]);

  const updateSettings = useCallback(
    async (patch) => {
      const optimistic = { ...settings, ...patch };
      setSettings(optimistic);
      writeLocalSettings(optimistic);
      if (!apiAvailable && !shouldTryApi()) return optimistic;
      try {
        const data = await apiRequest('/api/settings', {
          method: 'PUT',
          body: patch,
        });
        setSettings(data.settings);
        writeLocalSettings(data.settings);
        return data.settings;
      } catch {
        return optimistic;
      }
    },
    [apiAvailable, settings]
  );

  const saveScore = useCallback(
    async (game, level, stars, points = 0) => {
      const entry = {
        game,
        level,
        stars,
        points,
        date: new Date().toISOString(),
      };
      const rows = [...readLocalScores(), entry];
      writeLocalScores(rows);
      setBestScores(buildBestMapFromRows(rows));

      if (!apiAvailable && !shouldTryApi()) return { score: entry };
      try {
        const data = await apiRequest('/api/scores', {
          method: 'POST',
          body: { game, level, stars, points },
        });
        await refreshBestScores();
        return data;
      } catch {
        return { score: entry };
      }
    },
    [apiAvailable, refreshBestScores]
  );

  const getGamePhotoUrl = useCallback(
    (gameId) => {
      const key = GAME_PHOTO_MAP[gameId];
      return (key && photos[key]) || photoUrl;
    },
    [photos, photoUrl]
  );

  const getGamePhotoImage = useCallback(
    (gameId) => {
      const key = GAME_PHOTO_MAP[gameId];
      return (key && photoImages[key]) || photoImage;
    },
    [photoImages, photoImage]
  );

  const value = {
    settings,
    bestScores,
    photoUrl,
    photoImage,
    photos,
    photoImages,
    getGamePhotoUrl,
    getGamePhotoImage,
    loading,
    apiAvailable,
    updateSettings,
    saveScore,
    refreshBestScores,
    refreshPhoto,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
