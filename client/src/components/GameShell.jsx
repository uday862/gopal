import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GAME_BY_ID, LEVELS } from '../config/games';
import { playSound, speakText, stopSpeaking } from '../utils/audio';
import { StarRating } from './StarRating';
import { Confetti } from './Confetti';
import { FunnyBurst } from './FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';

export function GameShell({
  gameId,
  level,
  onLevelChange,
  onPlayAgain,
  result,
  extraInstruction,
  children,
}) {
  const { settings, updateSettings, getGamePhotoUrl, saveScore } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const meta = GAME_BY_ID[gameId];
  const photoUrl = getGamePhotoUrl(gameId);
  const [savedFlag, setSavedFlag] = useState(false);

  const instructionText = extraInstruction || meta.instruction;

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (!result) {
      setSavedFlag(false);
      return;
    }
    if (!savedFlag) {
      setSavedFlag(true);
      if (result.stars > 0) {
        playSound('win', settings.soundOn);
      } else {
        playSound('oops', settings.soundOn);
      }
      saveScore(gameId, level, result.stars, result.points || 0).catch(() => {});
    }
  }, [result, savedFlag, gameId, level, saveScore, settings.soundOn]);

  const handleToggleSound = () => {
    const next = !settings.soundOn;
    if (next) playSound('click', true);
    else stopSpeaking();
    updateSettings({ soundOn: next }).catch(() => {});
  };

  const handleReadAloud = () => {
    playSound('click', settings.soundOn);
    speakText(instructionText, true);
  };

  return (
    <div className="game-shell">
      <FunnyBurst bursts={bursts} />
      <div className="game-header">
        <div className="game-title-wrap">
          <Link
            to="/"
            className="btn btn-white btn-sm"
            onClick={() => playSound('click', settings.soundOn)}
          >
            🏠 Home
          </Link>
          <div className="game-title-emoji" style={{ background: meta.bg }}>
            {meta.emoji}
          </div>
          <h1>{meta.title}</h1>
        </div>

        <div className="game-controls-bar">
          <div className="level-tabs" role="group" aria-label="Difficulty level">
            {LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`level-tab ${level === lvl ? 'active' : ''}`}
                onClick={() => {
                  playSound('click', settings.soundOn);
                  onLevelChange(lvl);
                }}
              >
                {lvl}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-coral btn-sm btn-icon"
            title="Play laugh sound!"
            onClick={(e) => {
              playSound('laugh', true);
              triggerBurst(e.clientX || window.innerWidth / 2, e.clientY || 120, {
                word: 'HA HA HA! 😂',
                color: '#ff6b6b',
                emojis: ['😂', '🤣', '🎉', '⭐', '❤️'],
                count: 8,
              });
            }}
            aria-label="Play laugh sound"
          >
            😂
          </button>
          <button
            type="button"
            className="btn btn-white btn-sm btn-icon"
            title={settings.soundOn ? 'Mute sound' : 'Turn sound on'}
            onClick={handleToggleSound}
            aria-label={settings.soundOn ? 'Mute sound' : 'Turn sound on'}
          >
            {settings.soundOn ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className="btn btn-sun btn-sm"
            onClick={() => {
              playSound('click', settings.soundOn);
              onPlayAgain();
            }}
          >
            🔄 Play Again
          </button>
        </div>
      </div>

      <div className="instruction-bar">
        <span>💡 {instructionText}</span>
        <button
          type="button"
          className="btn btn-sm"
          onClick={handleReadAloud}
        >
          🗣️ Read Aloud
        </button>
      </div>

      <div className="game-stage">{children}</div>

      {result && (
        <>
          <Confetti show={result.stars >= 2} />
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="result-modal">
              {photoUrl && <img src={photoUrl} alt={settings.heroName} className="result-hero-img" />}
              <h2>{result.heading || (result.stars === 3 ? 'Super Star!' : result.stars >= 1 ? 'Awesome Job!' : 'Nice Try!')}</h2>
              <div className="result-stars">
                <StarRating count={result.stars} max={3} large animate />
              </div>
              <p className="result-score-text">{result.message}</p>
              <div className="result-actions">
                <button
                  type="button"
                  className="btn btn-mint btn-lg"
                  onClick={() => {
                    playSound('click', settings.soundOn);
                    onPlayAgain();
                  }}
                >
                  🔄 Play Again
                </button>
                <Link
                  to="/"
                  className="btn btn-sun btn-lg"
                  onClick={() => playSound('click', settings.soundOn)}
                >
                  🏠 Home
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
