import React, { useCallback, useEffect, useState } from 'react';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { playSound, speakText } from '../utils/audio';

const GRID_BY_LEVEL = { easy: 2, medium: 3, hard: 4 };

function makeShuffled(total) {
  const arr = Array.from({ length: total }, (_, i) => i);
  // Fisher-Yates shuffle ensuring not already solved
  let attempts = 0;
  do {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    attempts++;
  } while (arr.every((v, idx) => v === idx) && attempts < 10);
  return arr;
}

export function PhotoPuzzleGame() {
  const { settings, getGamePhotoUrl } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const photoUrl = getGamePhotoUrl('photo-puzzle');
  const [level, setLevel] = useState(settings.difficulty || 'easy');
  const grid = GRID_BY_LEVEL[level];
  const total = grid * grid;

  const [tiles, setTiles] = useState(() => makeShuffled(total));
  const [selected, setSelected] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [moves, setMoves] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null);

  const resetPuzzle = useCallback(
    (nextLevel = level) => {
      const g = GRID_BY_LEVEL[nextLevel];
      setTiles(makeShuffled(g * g));
      setSelected(null);
      setDragIdx(null);
      setDragOverIdx(null);
      setMoves(0);
      setResult(null);
    },
    [level]
  );

  useEffect(() => {
    resetPuzzle(level);
  }, [level, resetPuzzle]);

  const swapTiles = useCallback(
    (a, b) => {
      if (a === b || a === null || b === null || result) return;
      setTiles((prev) => {
        const next = [...prev];
        [next[a], next[b]] = [next[b], next[a]];
        const nextMoves = moves + 1;
        setMoves(nextMoves);

        if (next[b] === b || next[a] === a) {
          playSound('giggle', settings.soundOn);
          triggerBurst(window.innerWidth / 2, window.innerHeight * 0.45, {
            word: 'YES! HEE HEE! 🧩',
            color: '#06d6a0',
            emojis: ['🧩', '⭐', '😂', '✨'],
            count: 7,
          });
        } else {
          playSound('click', settings.soundOn);
        }

        if (next.every((val, idx) => val === idx)) {
          const par = total * 1.4;
          const stars = nextMoves <= par ? 3 : nextMoves <= par * 1.8 ? 2 : 1;
          speakText('Yay! Puzzle solved!', settings.soundOn);
          setResult({
            stars,
            points: Math.max(20, total * 25 - nextMoves * 2),
            message: `Solved the ${total}-piece puzzle in ${nextMoves} moves!`,
          });
        }
        return next;
      });
      setSelected(null);
    },
    [moves, result, settings.soundOn, total, triggerBurst]
  );

  const handleTileClick = (idx) => {
    if (result) return;
    if (selected === null) {
      setSelected(idx);
      playSound('flip', settings.soundOn);
    } else if (selected === idx) {
      setSelected(null);
    } else {
      swapTiles(selected, idx);
    }
  };

  // Keyboard swap controls
  useEffect(() => {
    const onKey = (e) => {
      if (result) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        setSelected((cur) => {
          if (cur === null) return 0;
          if (e.key === 'ArrowRight') return Math.min(total - 1, cur + 1);
          if (e.key === 'ArrowLeft') return Math.max(0, cur - 1);
          if (e.key === 'ArrowDown') return Math.min(total - 1, cur + grid);
          return Math.max(0, cur - grid);
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [grid, result, total]);

  const correctCount = tiles.filter((val, idx) => val === idx).length;

  return (
    <GameShell
      gameId="photo-puzzle"
      level={level}
      onLevelChange={(lvl) => setLevel(lvl)}
      onPlayAgain={() => resetPuzzle(level)}
      result={result}
      extraInstruction={`Drag or tap two pieces to swap them and rebuild ${settings.heroName}'s photo! (${total} pieces)`}
    >
      <FunnyBurst bursts={bursts} />
      <div className="hud-row">
        <span className="hud-pill accent">🧩 Right Spot: {correctCount} / {total}</span>
        <span className="hud-pill">✋ Moves: {moves}</span>
        <button
          type="button"
          className="btn btn-white btn-sm"
          onClick={() => setShowHint((h) => !h)}
        >
          {showHint ? '🙈 Hide Picture' : '👀 Peek Picture'}
        </button>
      </div>

      <div
        className="puzzle-board"
        style={{
          gridTemplateColumns: `repeat(${grid}, 1fr)`,
          gridTemplateRows: `repeat(${grid}, 1fr)`,
          position: 'relative',
        }}
      >
        {tiles.map((pieceId, idx) => {
          const origRow = Math.floor(pieceId / grid);
          const origCol = pieceId % grid;
          const posX = grid > 1 ? (origCol / (grid - 1)) * 100 : 0;
          const posY = grid > 1 ? (origRow / (grid - 1)) * 100 : 0;
          const isCorrect = pieceId === idx;
          const isSelected = selected === idx;
          const isDragOver = dragOverIdx === idx;

          return (
            <button
              key={idx}
              type="button"
              draggable
              className={`puzzle-tile ${isCorrect ? 'correct' : ''} ${isSelected ? 'selected' : ''} ${
                isDragOver ? 'drag-over' : ''
              }`}
              onClick={() => handleTileClick(idx)}
              onDragStart={() => {
                setDragIdx(idx);
                setSelected(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverIdx(idx);
              }}
              onDragLeave={() => setDragOverIdx(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null) swapTiles(dragIdx, idx);
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              aria-label={`Puzzle slot ${idx + 1}${isCorrect ? ', correct' : ''}`}
              style={{
                backgroundImage: photoUrl ? `url("${photoUrl}")` : undefined,
                backgroundSize: `${grid * 100}% ${grid * 100}%`,
                backgroundPosition: `${posX}% ${posY}%`,
                backgroundRepeat: 'no-repeat',
              }}
            >
              {!photoUrl && (
                <span style={{ fontWeight: 900, fontSize: '1.5rem' }}>{pieceId + 1}</span>
              )}
            </button>
          );
        })}

        {showHint && photoUrl && (
          <img
            src={photoUrl}
            alt="Puzzle hint"
            style={{
              position: 'absolute',
              inset: 8,
              width: 'calc(100% - 16px)',
              height: 'calc(100% - 16px)',
              objectFit: 'cover',
              borderRadius: 16,
              opacity: 0.45,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      <p style={{ margin: 0, fontWeight: 700, color: '#475569' }}>
        Tip: Easy = 4 pieces, Medium = 9 pieces, Hard = 16 pieces!
      </p>
    </GameShell>
  );
}
