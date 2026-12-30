import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { drawHeroCircle } from '../utils/canvas';
import { playSound, speakText } from '../utils/audio';

const COSTUMES = [
  { id: 'super', label: 'Superhero', bg: '#3b82f6', accent: '#ef4444', badge: '⚡', hat: 'mask', photo: 'running' },
  { id: 'astro', label: 'Astronaut', bg: '#0f172a', accent: '#38bdf8', badge: '🚀', hat: 'helmet', photo: 'bench' },
  { id: 'pirate', label: 'Pirate', bg: '#0284c7', accent: '#1e293b', badge: '🏴‍☠️', hat: 'pirate', photo: 'running' },
  { id: 'chef', label: 'Chef', bg: '#fb923c', accent: '#ffffff', badge: '👨‍🍳', hat: 'chef', photo: 'bench' },
  { id: 'wizard', label: 'Wizard', bg: '#7c3aed', accent: '#fbbf24', badge: '✨', hat: 'wizard', photo: 'krishna-full' },
  { id: 'prince', label: 'Krishna Crown', bg: '#ec4899', accent: '#facc15', badge: '👑', hat: 'none', photo: 'krishna-close' },
  { id: 'racer', label: 'Racer', bg: '#10b981', accent: '#ef4444', badge: '🏁', hat: 'racer', photo: 'running' },
  { id: 'detective', label: 'Detective', bg: '#a16207', accent: '#fde68a', badge: '🔍', hat: 'detective', photo: 'krishna-full' },
];

const PAIRS_BY_LEVEL = { easy: 4, medium: 6, hard: 8 };

function buildDeck(pairsCount) {
  const chosen = COSTUMES.slice(0, pairsCount);
  const deck = [...chosen, ...chosen].map((c, idx) => ({
    uid: `${c.id}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    costume: c,
  }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function CostumeCanvas({ costume, photoImage }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 160, 160);

    // Background
    ctx.fillStyle = costume.bg;
    ctx.fillRect(0, 0, 160, 160);

    // Stars/dots decoration
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    [
      [24, 26, 8],
      [134, 30, 6],
      [28, 128, 7],
      [132, 124, 9],
    ].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cape/shoulders for superhero or uniform
    ctx.fillStyle = costume.accent;
    ctx.beginPath();
    ctx.arc(80, 152, 58, Math.PI, 0);
    ctx.fill();

    // Hero face
    drawHeroCircle(ctx, photoImage, 80, 82, 42, { borderColor: '#ffffff', borderWidth: 4 });

    // Drawn costume hat / gear
    if (costume.hat === 'crown') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(46, 52);
      ctx.lineTo(54, 20);
      ctx.lineTo(68, 38);
      ctx.lineTo(80, 16);
      ctx.lineTo(92, 38);
      ctx.lineTo(106, 20);
      ctx.lineTo(114, 52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (costume.hat === 'wizard') {
      ctx.fillStyle = '#5b21b6';
      ctx.beginPath();
      ctx.moveTo(38, 52);
      ctx.lineTo(80, 8);
      ctx.lineTo(122, 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(80, 34, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (costume.hat === 'chef') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(62, 34, 18, 0, Math.PI * 2);
      ctx.arc(80, 26, 22, 0, Math.PI * 2);
      ctx.arc(98, 34, 18, 0, Math.PI * 2);
      ctx.fillRect(50, 34, 60, 18);
      ctx.fill();
    } else if (costume.hat === 'pirate') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(34, 52);
      ctx.quadraticCurveTo(80, 10, 126, 52);
      ctx.closePath();
      ctx.fill();
    } else if (costume.hat === 'helmet') {
      ctx.strokeStyle = 'rgba(224,242,254,0.9)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(80, 82, 48, 0, Math.PI * 2);
      ctx.stroke();
    } else if (costume.hat === 'mask') {
      ctx.fillStyle = 'rgba(239,68,68,0.65)';
      ctx.fillRect(46, 62, 68, 12);
    } else if (costume.hat === 'racer') {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(80, 82, 46, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (costume.hat === 'detective') {
      ctx.fillStyle = '#713f12';
      ctx.fillRect(36, 42, 88, 10);
      ctx.beginPath();
      ctx.roundRect(48, 22, 64, 24, 10);
      ctx.fill();
    }

    // Small emoji badge top-right
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(costume.badge, 152, 8);
  }, [costume, photoImage]);

  return <canvas ref={ref} width={160} height={160} />;
}

export function MemoryMatchGame() {
  const { settings, photoImage, photoImages } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const [level, setLevel] = useState(settings.difficulty || 'easy');
  const pairsCount = PAIRS_BY_LEVEL[level];
  const [deck, setDeck] = useState(() => buildDeck(pairsCount));
  const [flipped, setFlipped] = useState([]);
  const [matchedIds, setMatchedIds] = useState([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [result, setResult] = useState(null);

  const resetGame = useCallback(
    (nextLevel = level) => {
      setDeck(buildDeck(PAIRS_BY_LEVEL[nextLevel]));
      setFlipped([]);
      setMatchedIds([]);
      setMoves(0);
      setLocked(false);
      setResult(null);
    },
    [level]
  );

  useEffect(() => {
    resetGame(level);
  }, [level, resetGame]);

  const handleFlip = (idx) => {
    if (locked || result) return;
    const card = deck[idx];
    if (flipped.includes(idx) || matchedIds.includes(card.costume.id)) return;

    playSound('flip', settings.soundOn);
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setLocked(true);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (deck[a].costume.id === deck[b].costume.id) {
        const nextMatched = [...matchedIds, deck[a].costume.id];
        setMatchedIds(nextMatched);
        playSound('match', settings.soundOn);
        triggerBurst(window.innerWidth / 2, window.innerHeight * 0.42, {
          word: 'MATCH! HA HA! 🎉',
          color: '#ec4899',
          emojis: ['😂', '🎭', '⭐', '❤️', '🎉'],
          count: 9,
        });
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
          if (nextMatched.length === pairsCount) {
            const par = pairsCount * 1.6;
            const stars = nextMoves <= par ? 3 : nextMoves <= par * 2.2 ? 2 : 1;
            speakText('All costume pairs matched!', settings.soundOn);
            setResult({
              stars,
              points: Math.max(20, pairsCount * 30 - nextMoves * 3),
              message: `Matched all ${pairsCount} costume pairs in ${nextMoves} moves!`,
            });
          }
        }, 520);
      } else {
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 850);
      }
    }
  };

  const cols = level === 'easy' ? 4 : 4;

  return (
    <GameShell
      gameId="memory-match"
      level={level}
      onLevelChange={(lvl) => setLevel(lvl)}
      onPlayAgain={() => resetGame(level)}
      result={result}
      extraInstruction={`Flip two cards to match pairs of ${settings.heroName} in fun costumes!`}
    >
      <FunnyBurst bursts={bursts} />
      <div className="hud-row">
        <span className="hud-pill accent">🎭 Pairs: {matchedIds.length} / {pairsCount}</span>
        <span className="hud-pill">✋ Moves: {moves}</span>
      </div>

      <div
        className="memory-grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
        }}
      >
        {deck.map((card, idx) => {
          const isMatched = matchedIds.includes(card.costume.id);
          const isFlipped = flipped.includes(idx) || isMatched;
          return (
            <button
              key={card.uid}
              type="button"
              className={`memory-card ${isFlipped ? 'flipped' : ''} ${isMatched ? 'matched' : ''}`}
              onClick={() => handleFlip(idx)}
              aria-label={isFlipped ? card.costume.label : `Card ${idx + 1}`}
            >
              <div className="memory-card-inner">
                <div className="memory-face memory-back">?</div>
                <div className="memory-face memory-front">
                  <CostumeCanvas costume={card.costume} photoImage={photoImages[card.costume.photo] || photoImage} />
                  <span className="memory-costume-label">{card.costume.label}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}
