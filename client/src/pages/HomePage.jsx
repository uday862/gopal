import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GAMES } from '../config/games';
import { StarRating } from '../components/StarRating';
import { Confetti } from '../components/Confetti';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { playSound, speakFunny } from '../utils/audio';

const TICKLE_WORDS = [
  'HEE HEE! 🤭',
  'HA HA HA! 😂',
  'TICKLE! 😜',
  'WOOHOO! 🎉',
  'BOING! ⭐',
  'SO SILLY! 🤪',
];

const TICKLE_BUBBLES = [
  'Stop tickling me! HA HA! 😂',
  'Hee hee! That tickles so much! 🤭',
  'I am the Game World Superstar! 👑',
  'Tap Dance Party for a silly wiggle! 🎉',
  'Ready to collect all 24 stars? ⭐',
];

export function HomePage() {
  const { settings, bestScores, photoUrl, getGamePhotoUrl, updateSettings } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const [tickled, setTickled] = useState(false);
  const [speech, setSpeech] = useState('');
  const [danceParty, setDanceParty] = useState(false);

  const totalStars = GAMES.reduce((sum, g) => sum + (bestScores[g.id]?.bestStars || 0), 0);
  const maxStars = GAMES.length * 3;
  const totalPlays = GAMES.reduce((sum, g) => sum + (bestScores[g.id]?.plays || 0), 0);

  const toggleSound = () => {
    const next = !settings.soundOn;
    if (next) playSound('click', true);
    updateSettings({ soundOn: next }).catch(() => {});
  };

  const handleTickleHero = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setTickled(false);
    window.requestAnimationFrame(() => setTickled(true));
    window.setTimeout(() => setTickled(false), 740);

    const soundPick = Math.random() < 0.5 ? 'laugh' : 'tickle';
    playSound(soundPick, true);
    if (Math.random() < 0.45) {
      speakFunny(settings.soundOn);
    }
    setSpeech(TICKLE_BUBBLES[Math.floor(Math.random() * TICKLE_BUBBLES.length)]);
    triggerBurst(cx, cy, {
      word: TICKLE_WORDS[Math.floor(Math.random() * TICKLE_WORDS.length)],
      count: 9,
    });
  };

  const handleDanceParty = () => {
    setDanceParty(true);
    playSound('party', true);
    setSpeech(`Party time, ${settings.heroName}! HA HA! 🎉`);
    triggerBurst(window.innerWidth / 2, window.innerHeight * 0.35, {
      word: 'DANCE PARTY! 🎉',
      color: '#8338ec',
      emojis: ['🎉', '😂', '💃', '⭐', '🎈', '🤩'],
      count: 10,
    });
    window.setTimeout(() => setDanceParty(false), 3600);
  };

  return (
    <div className="app-container">
      <FunnyBurst bursts={bursts} />
      <Confetti show={danceParty} />

      <header className="top-bar">
        <div className="top-bar-brand">
          {photoUrl ? (
            <img src={photoUrl} alt={settings.heroName} className="brand-avatar" />
          ) : (
            <span className="brand-avatar" style={{ display: 'grid', placeItems: 'center' }}>
              😄
            </span>
          )}
          <span>{settings.heroName}&apos;s Game World</span>
        </div>

        <div className="top-bar-actions">
          <div className="star-pill" title="Total best stars collected">
            ⭐ {totalStars} / {maxStars}
          </div>
          <button
            type="button"
            className="btn btn-coral btn-sm"
            onClick={handleDanceParty}
          >
            🎉 Dance Party!
          </button>
          <button
            type="button"
            className="btn btn-sun btn-sm"
            onClick={(e) => {
              playSound('laugh', true);
              triggerBurst(e.clientX || window.innerWidth / 2, e.clientY || 120, {
                word: 'HA HA HA! 😂',
                color: '#ff6b6b',
                emojis: ['😂', '🤣', '😄', '⭐', '❤️'],
                count: 8,
              });
            }}
            title="Hear a laugh!"
          >
            😂 Laugh
          </button>
          <button
            type="button"
            className="btn btn-white btn-sm"
            onClick={toggleSound}
            aria-label={settings.soundOn ? 'Turn sound off' : 'Turn sound on'}
          >
            {settings.soundOn ? '🔊 Sound On' : '🔇 Sound Off'}
          </button>
          <Link
            to="/parent"
            className="btn btn-berry btn-sm"
            onClick={() => playSound('click', settings.soundOn)}
          >
            ⚙️ Parent
          </Link>
        </div>
      </header>

      <section className="hero-banner">
        <div
          className={`hero-photo-frame clickable ${tickled ? 'tickled' : ''}`}
          onClick={handleTickleHero}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleTickleHero(e);
          }}
          aria-label={`Tickle ${settings.heroName}!`}
        >
          <div className="hero-crown" aria-hidden="true">
            👑
          </div>
          <div className="hero-photo-ring">
            {photoUrl ? (
              <img src={photoUrl} alt={settings.heroName} className="hero-photo" />
            ) : (
              <div
                className="hero-photo"
                style={{ display: 'grid', placeItems: 'center', fontSize: '4.5rem' }}
              >
                😄
              </div>
            )}
          </div>
          <span className="tickle-hint-pill">👆 Tickle Me!</span>
        </div>

        <div className="hero-copy">
          {speech && <div className="hero-speech-bubble">{speech}</div>}
          <h1 className="hero-title">{settings.heroName}&apos;s Game World</h1>
          <p className="hero-subtitle">
            Tap {settings.heroName}&apos;s face to tickle him, or jump into a game below and giggle!
          </p>
          <div className="hero-stats">
            <span className="mini-stat">⭐ {totalStars} Stars</span>
            <span className="mini-stat">🎮 {totalPlays} Played</span>
            <span className="mini-stat" style={{ textTransform: 'capitalize' }}>
              🎯 Level: {settings.difficulty}
            </span>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <h2>Choose a Game! (8 Silly Adventures)</h2>
      </div>

      <main className={`games-grid ${danceParty ? 'dance-party' : ''}`}>
        {GAMES.map((game) => {
          const stars = bestScores[game.id]?.bestStars || 0;
          const cardPhoto = getGamePhotoUrl(game.id);
          return (
            <Link
              key={game.id}
              to={`/game/${game.id}`}
              className="game-card"
              style={{
                background: game.bg,
                '--card-shadow': game.colorDark,
              }}
              onClick={() => playSound('giggle', settings.soundOn)}
            >
              <span className="game-card-num">{game.order}</span>
              {cardPhoto && (
                <img src={cardPhoto} alt={settings.heroName} className="game-card-face" />
              )}
              <div className="game-card-icon" aria-hidden="true">
                {game.emoji}
              </div>
              <h3 className="game-card-title">{game.title}</h3>
              <p className="game-card-tagline">{game.tagline}</p>
              <div className="game-card-stars">
                <StarRating count={stars} max={3} />
              </div>
            </Link>
          );
        })}
      </main>
    </div>
  );
}
