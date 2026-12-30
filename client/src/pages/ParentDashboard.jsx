import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { buildLocalProgress, useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';
import { GAME_BY_ID, LEVELS } from '../config/games';
import { StarRating } from '../components/StarRating';

export function ParentDashboard() {
  const { settings, updateSettings, photoUrl, refreshPhoto, apiAvailable } = useAuth();
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [heroName, setHeroName] = useState(settings.heroName);
  const [heroAge, setHeroAge] = useState(settings.heroAge);
  const [difficulty, setDifficulty] = useState(settings.difficulty);
  const [soundOn, setSoundOn] = useState(settings.soundOn);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setHeroName(settings.heroName);
    setHeroAge(settings.heroAge);
    setDifficulty(settings.difficulty);
    setSoundOn(settings.soundOn);
  }, [settings]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!apiAvailable) {
        if (active) {
          setProgress(buildLocalProgress());
          setLoading(false);
        }
        return;
      }
      try {
        const data = await apiRequest('/api/progress');
        if (active) setProgress(data);
      } catch {
        if (active) setProgress(buildLocalProgress());
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiAvailable]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await updateSettings({
        heroName: heroName.trim(),
        heroAge: Number(heroAge),
        difficulty,
        soundOn,
      });
      setNotice('Settings saved!');
    } catch (err) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!apiAvailable) {
      setError('Photo upload requires the backend API (VITE_API_URL). Currently using built-in photos.');
      e.target.value = '';
      return;
    }
    setError('');
    setNotice('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      await apiRequest('/api/hero-photo', { method: 'POST', body: formData });
      await refreshPhoto();
      setNotice('Hero photo updated privately!');
    } catch (err) {
      setError(err.message || 'Could not upload photo.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const summary = progress?.summary || {
    totalGamesPlayed: 0,
    totalBestStars: 0,
    maxBestStars: 24,
    totalStarsEarned: 0,
    gamesTried: 0,
    totalGames: 8,
  };

  return (
    <div className="app-container">
      <header className="top-bar">
        <div className="top-bar-brand">
          <span>👨‍👩‍👦 Parent Dashboard</span>
        </div>
        <div className="top-bar-actions">
          <Link to="/" className="btn btn-sun btn-sm">
            🏠 Back to Games
          </Link>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      <section className="dashboard-grid">
        <div className="summary-card">
          <div className="summary-icon" style={{ background: '#dbeafe' }}>
            🎮
          </div>
          <div>
            <div className="summary-value">{summary.totalGamesPlayed}</div>
            <div className="summary-label">Total Games Played</div>
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-icon" style={{ background: '#fef3c7' }}>
            ⭐
          </div>
          <div>
            <div className="summary-value">
              {summary.totalBestStars} / {summary.maxBestStars}
            </div>
            <div className="summary-label">Best Stars Progress</div>
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-icon" style={{ background: '#dcfce7' }}>
            🏆
          </div>
          <div>
            <div className="summary-value">{summary.totalStarsEarned}</div>
            <div className="summary-label">Total Stars Earned</div>
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-icon" style={{ background: '#f3e8ff' }}>
            🗺️
          </div>
          <div>
            <div className="summary-value">
              {summary.gamesTried} / {summary.totalGames}
            </div>
            <div className="summary-label">Games Explored</div>
          </div>
        </div>
      </section>

      <section className="panel-card">
        <h2>⚙️ Game Settings</h2>
        <form onSubmit={handleSaveSettings}>
          <div className="settings-grid">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="heroName">Child&apos;s Name</label>
              <input
                id="heroName"
                type="text"
                className="form-input"
                maxLength={30}
                value={heroName}
                onChange={(e) => setHeroName(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="heroAge">Age</label>
              <input
                id="heroAge"
                type="number"
                className="form-input"
                min={1}
                max={18}
                value={heroAge}
                onChange={(e) => setHeroAge(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="difficulty">Default Difficulty</label>
              <select
                id="difficulty"
                className="form-input"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <button
                type="button"
                className={`toggle-btn ${soundOn ? 'on' : ''}`}
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => setSoundOn((prev) => !prev)}
              >
                {soundOn ? '🔊 Sound Effects On' : '🔇 Sound Effects Off'}
              </button>
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <button type="submit" className="btn btn-mint" disabled={saving}>
              {saving ? 'Saving...' : '💾 Save Settings'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel-card">
        <h2>🖼️ Hero Photo</h2>
        <div className="photo-upload-row">
          {photoUrl ? (
            <img src={photoUrl} alt={settings.heroName} className="photo-preview" />
          ) : (
            <div className="photo-preview" style={{ display: 'grid', placeItems: 'center', fontSize: '2.2rem' }}>
              😄
            </div>
          )}
          <div style={{ flex: 1, minWidth: 220 }}>
            <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#475569' }}>
              Upload a square PNG, JPG, or WebP photo and it will appear as the hero across every game.
            </p>
            <label className="btn btn-sm" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
              {uploading ? 'Uploading...' : '📷 Upload New Photo (PNG / JPG / WebP)'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoUpload}
                disabled={uploading}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        </div>
      </section>

      <section className="panel-card">
        <h2>📊 Stars & Progress Per Game</h2>
        {loading ? (
          <p style={{ fontWeight: 700 }}>Loading progress...</p>
        ) : (
          <div className="table-wrap">
            <table className="progress-table">
              <thead>
                <tr>
                  <th>Game</th>
                  <th>Plays</th>
                  <th>Best Stars</th>
                  <th>Progress</th>
                  <th>Best Points</th>
                  <th>Easy / Med / Hard</th>
                  <th>Last Played</th>
                </tr>
              </thead>
              <tbody>
                {(progress?.games || []).map((g) => {
                  const meta = GAME_BY_ID[g.game];
                  const pct = Math.round((g.bestStars / 3) * 100);
                  return (
                    <tr key={g.game}>
                      <td>
                        <span style={{ marginRight: 8 }}>{meta?.emoji}</span>
                        {g.title}
                      </td>
                      <td>{g.plays}</td>
                      <td>
                        <div
                          style={{
                            display: 'inline-block',
                            background: '#334155',
                            padding: '3px 9px',
                            borderRadius: 999,
                          }}
                        >
                          <StarRating count={g.bestStars} max={3} />
                        </div>
                      </td>
                      <td>
                        <div className="progress-bar-bg">
                          <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td>{g.bestPoints}</td>
                      <td>
                        {g.byLevel.easy.bestStars}★ / {g.byLevel.medium.bestStars}★ /{' '}
                        {g.byLevel.hard.bestStars}★
                      </td>
                      <td>
                        {g.lastPlayed ? new Date(g.lastPlayed).toLocaleDateString() : 'Not yet'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel-card">
        <h2>🕒 Recent Play Activity</h2>
        {(progress?.recent || []).length === 0 ? (
          <p style={{ fontWeight: 700, color: '#64748b' }}>
            No games played yet. Jump in and earn your first star!
          </p>
        ) : (
          <div className="table-wrap">
            <table className="progress-table">
              <thead>
                <tr>
                  <th>Game</th>
                  <th>Level</th>
                  <th>Stars</th>
                  <th>Points</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {progress.recent.map((row, i) => (
                  <tr key={i}>
                    <td>
                      {GAME_BY_ID[row.game]?.emoji} {GAME_BY_ID[row.game]?.title || row.game}
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{row.level}</td>
                    <td>{'⭐'.repeat(row.stars) || '—'}</td>
                    <td>{row.points}</td>
                    <td>{new Date(row.date).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
