import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { drawHeroCircle, drawRoundedRect } from '../utils/canvas';
import { playSound, speakText } from '../utils/audio';

const TOTAL_QUESTIONS = { easy: 6, medium: 8, hard: 10 };

function makeQuestion(level) {
  let a = 1;
  let b = 1;
  let op = '+';
  let answer = 2;

  if (level === 'easy') {
    a = 1 + Math.floor(Math.random() * 4);
    b = 1 + Math.floor(Math.random() * (6 - a));
    answer = a + b;
  } else if (level === 'medium') {
    op = Math.random() < 0.65 ? '+' : '-';
    if (op === '+') {
      a = 1 + Math.floor(Math.random() * 6);
      b = 1 + Math.floor(Math.random() * 5);
      answer = a + b;
    } else {
      a = 4 + Math.floor(Math.random() * 7);
      b = 1 + Math.floor(Math.random() * (a - 1));
      answer = a - b;
    }
  } else {
    const r = Math.random();
    if (r < 0.4) {
      op = '+';
      a = 4 + Math.floor(Math.random() * 10);
      b = 3 + Math.floor(Math.random() * 8);
      answer = a + b;
    } else if (r < 0.75) {
      op = '-';
      a = 8 + Math.floor(Math.random() * 12);
      b = 2 + Math.floor(Math.random() * (a - 2));
      answer = a - b;
    } else {
      op = '×';
      a = 2 + Math.floor(Math.random() * 4);
      b = 2 + Math.floor(Math.random() * 3);
      answer = a * b;
    }
  }

  const choices = new Set([answer]);
  while (choices.size < 3) {
    const offset = (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? 1 : -1);
    const candidate = answer + offset;
    if (candidate >= 0 && candidate !== answer) choices.add(candidate);
  }
  const arr = Array.from(choices);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const spokenOp = op === '+' ? 'plus' : op === '-' ? 'minus' : 'times';
  return {
    text: `${a} ${op} ${b} = ?`,
    spoken: `What is ${a} ${spokenOp} ${b}?`,
    answer,
    choices: arr,
  };
}

const PLATFORMS = [
  { x: 150, y: 265 },
  { x: 360, y: 205 },
  { x: 570, y: 265 },
];

export function MathsJumpGame() {
  const { settings, getGamePhotoImage } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const photoImage = getGamePhotoImage('maths-jump');
  const [level, setLevel] = useState(settings.difficulty || 'easy');
  const [question, setQuestion] = useState(() => makeQuestion(level));
  const [step, setStep] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [result, setResult] = useState(null);

  const canvasRef = useRef(null);
  const animRef = useRef({
    heroX: 360,
    heroY: 365,
    startX: 360,
    startY: 365,
    targetX: 360,
    targetY: 365,
    t: 1,
    returning: false,
    celebrate: false,
  });

  const totalQ = TOTAL_QUESTIONS[level];

  const resetGame = useCallback(
    (nextLevel = level) => {
      const q = makeQuestion(nextLevel);
      setQuestion(q);
      setStep(0);
      setMistakes(0);
      setBusy(false);
      setFeedback('');
      setResult(null);
      animRef.current = {
        heroX: 360,
        heroY: 365,
        startX: 360,
        startY: 365,
        targetX: 360,
        targetY: 365,
        t: 1,
        returning: false,
        celebrate: false,
      };
      speakText(q.spoken, settings.soundOn);
    },
    [level, settings.soundOn]
  );

  useEffect(() => {
    resetGame(level);
  }, [level, resetGame]);

  const handleChoose = useCallback(
    (choiceIdx) => {
      if (busy || result) return;
      const val = question.choices[choiceIdx];
      const plat = PLATFORMS[choiceIdx];
      setBusy(true);
      playSound('jump', settings.soundOn);

      const isRight = val === question.answer;
      animRef.current = {
        heroX: 360,
        heroY: 365,
        startX: 360,
        startY: 365,
        targetX: plat.x,
        targetY: plat.y - 42,
        t: 0,
        returning: !isRight,
        celebrate: isRight,
      };

      if (isRight) {
        setFeedback('Yay! Super silly jump! 😂');
        if (canvasRef.current) {
          const rect = canvasRef.current.getBoundingClientRect();
          triggerBurst(rect.left + (plat.x / 720) * rect.width, rect.top + (plat.y / 440) * rect.height, {
            word: 'BOING! YAY! ⭐',
            color: '#10b981',
            emojis: ['🐸', '⭐', '😂', '🎉', '✨'],
            count: 9,
          });
        }
        window.setTimeout(() => {
          playSound('giggle', settings.soundOn);
          const nextStep = step + 1;
          setStep(nextStep);
          if (nextStep >= totalQ) {
            const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
            setResult({
              stars,
              points: totalQ * 25 - mistakes * 5,
              message: `Amazing! You jumped across all ${totalQ} maths platforms!`,
            });
          } else {
            const q = makeQuestion(level);
            setQuestion(q);
            setFeedback('');
            animRef.current.heroX = 360;
            animRef.current.heroY = 365;
            animRef.current.t = 1;
            animRef.current.celebrate = false;
            setBusy(false);
            speakText(q.spoken, settings.soundOn);
          }
        }, 720);
      } else {
        setMistakes((m) => m + 1);
        setFeedback('BOING! Silly frog! Try again! 😜');
        if (canvasRef.current) {
          const rect = canvasRef.current.getBoundingClientRect();
          triggerBurst(rect.left + (plat.x / 720) * rect.width, rect.top + (plat.y / 440) * rect.height, {
            word: 'BOING! 😜',
            color: '#f59e0b',
            emojis: ['🐸', '😂', '💨'],
            count: 6,
          });
        }
        window.setTimeout(() => {
          playSound('boing', settings.soundOn);
          animRef.current.heroX = 360;
          animRef.current.heroY = 365;
          animRef.current.t = 1;
          setBusy(false);
        }, 720);
      }
    },
    [busy, level, mistakes, question, result, settings.soundOn, step, totalQ, triggerBurst]
  );

  // Keyboard shortcuts: 1, 2, 3 or ArrowLeft/ArrowUp/ArrowRight
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '1' || e.key === 'ArrowLeft') handleChoose(0);
      else if (e.key === '2' || e.key === 'ArrowUp') handleChoose(1);
      else if (e.key === '3' || e.key === 'ArrowRight') handleChoose(2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleChoose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;

    const render = () => {
      const a = animRef.current;
      if (a.t < 1) {
        a.t = Math.min(1, a.t + 0.045);
        const ease = a.t;
        const arc = Math.sin(ease * Math.PI) * 105;
        a.heroX = a.startX + (a.targetX - a.startX) * ease;
        a.heroY = a.startY + (a.targetY - a.startY) * ease - arc;
      }

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, 440);
      bg.addColorStop(0, '#a78bfa');
      bg.addColorStop(0.55, '#c4b5fd');
      bg.addColorStop(1, '#dcfce7');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 440);

      // Question banner
      drawRoundedRect(ctx, 180, 28, 360, 82, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#7c3aed';
      ctx.stroke();

      ctx.fillStyle = '#4c1d95';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(question.text, 360, 70);

      // 3 Answer platforms
      PLATFORMS.forEach((p, i) => {
        ctx.fillStyle = '#92400e';
        drawRoundedRect(ctx, p.x - 68, p.y + 8, 136, 30, 14);
        ctx.fill();

        ctx.fillStyle = i === 1 ? '#10b981' : '#34d399';
        drawRoundedRect(ctx, p.x - 74, p.y - 14, 148, 36, 18);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#064e3b';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText(String(question.choices[i]), p.x, p.y + 5);
      });

      // Home ground platform
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(0, 398, 720, 44);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, 392, 720, 14);

      // Hero character
      drawHeroCircle(ctx, photoImage, a.heroX, a.heroY, 36, {
        borderColor: a.celebrate ? '#ffe066' : '#ffffff',
        borderWidth: 5,
      });

      // Feedback ribbon
      if (feedback) {
        ctx.fillStyle = feedback.startsWith('Yay') ? '#15803d' : '#b91c1c';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(feedback, 360, 142);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [feedback, photoImage, question]);

  const handleCanvasPointer = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 720;
    const y = ((e.clientY - rect.top) / rect.height) * 440;
    PLATFORMS.forEach((p, i) => {
      if (Math.abs(x - p.x) < 82 && Math.abs(y - p.y) < 42) {
        handleChoose(i);
      }
    });
  };

  return (
    <GameShell
      gameId="maths-jump"
      level={level}
      onLevelChange={(lvl) => setLevel(lvl)}
      onPlayAgain={() => resetGame(level)}
      result={result}
      extraInstruction={`Jump to the right answer! ${question.text}`}
    >
      <FunnyBurst bursts={bursts} />
      <div className="hud-row">
        <span className="hud-pill accent">🧮 {question.text}</span>
        <span className="hud-pill">⭐ Jump: {step} / {totalQ}</span>
        <button
          type="button"
          className="btn btn-white btn-sm"
          onClick={() => speakText(question.spoken, true)}
        >
          🔊 Hear Question
        </button>
      </div>

      <div className="game-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={720}
          height={440}
          className="game-canvas"
          onPointerDown={handleCanvasPointer}
        />
      </div>

      <div className="answer-choices">
        {question.choices.map((val, i) => (
          <button
            key={`${step}-${i}`}
            type="button"
            className="answer-btn"
            disabled={busy}
            onClick={() => handleChoose(i)}
          >
            {val}
          </button>
        ))}
      </div>
    </GameShell>
  );
}
