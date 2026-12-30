import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { drawHeroCircle } from '../utils/canvas';
import { playSound, speakText } from '../utils/audio';

const LEVEL_CFG = {
  easy: { pool: ['1', '2', '3', '4', '5'], rounds: 6, speed: 0.72, count: 4 },
  medium: { pool: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'A', 'B', 'C', 'D', 'E', 'F'], rounds: 8, speed: 0.95, count: 5 },
  hard: { pool: [...'123456789'.split(''), '10', '11', '12', ...'ABCDEFGHIJKLMN'.split('')], rounds: 10, speed: 1.2, count: 6 },
};

const BALLOON_COLORS = ['#FF6B6B', '#FFD166', '#06D6A0', '#3A86FF', '#FF5FA2', '#A855F7'];

function pickTargetAndOptions(pool, count) {
  const target = pool[Math.floor(Math.random() * pool.length)];
  const opts = new Set([target]);
  while (opts.size < Math.min(count, pool.length)) {
    opts.add(pool[Math.floor(Math.random() * pool.length)]);
  }
  const arr = Array.from(opts);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { target, options: arr };
}

export function BalloonPopGame() {
  const { settings, getGamePhotoImage } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const photoImage = getGamePhotoImage('balloon-pop');
  const [level, setLevel] = useState(settings.difficulty || 'easy');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [target, setTarget] = useState('1');
  const [options, setOptions] = useState([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);

  const canvasRef = useRef(null);
  const stateRef = useRef({
    balloons: [],
    pops: [],
    target: '1',
    round: 0,
    score: 0,
    mistakes: 0,
    running: false,
    heroX: 110,
    heroBob: 0,
  });

  const cfg = LEVEL_CFG[level];

  const spawnWave = useCallback(
    (lvl = level, announce = true) => {
      const c = LEVEL_CFG[lvl];
      const { target: nextTarget, options: opts } = pickTargetAndOptions(c.pool, c.count);
      const laneW = 490 / opts.length;
      const balloons = opts.map((label, i) => ({
        id: `${Date.now()}-${i}`,
        label,
        x: 205 + laneW * i + laneW / 2,
        y: 380 + Math.random() * 110,
        r: 40,
        speed: c.speed * (0.85 + Math.random() * 0.3),
        color: BALLOON_COLORS[i % BALLOON_COLORS.length],
        wobble: Math.random() * Math.PI * 2,
        popped: false,
      }));
      stateRef.current.balloons = balloons;
      stateRef.current.target = nextTarget;
      setTarget(nextTarget);
      setOptions(opts);
      if (announce) {
        speakText(`Pop ${nextTarget}!`, settings.soundOn);
      }
    },
    [level, settings.soundOn]
  );

  const startGame = useCallback(
    (lvl = level) => {
      setRound(0);
      setScore(0);
      setMistakes(0);
      setResult(null);
      setRunning(true);
      stateRef.current = {
        balloons: [],
        pops: [],
        target: '1',
        round: 0,
        score: 0,
        mistakes: 0,
        running: true,
        heroX: 110,
        heroBob: 0,
      };
      spawnWave(lvl, true);
    },
    [level, spawnWave]
  );

  useEffect(() => {
    setRunning(false);
    setResult(null);
    stateRef.current.running = false;
    stateRef.current.balloons = [];
  }, [level]);

  const handlePopLabel = useCallback(
    (label) => {
      const st = stateRef.current;
      if (!st.running) return;
      const b = st.balloons.find((x) => !x.popped && x.label === label);
      if (label === st.target) {
        if (b) {
          b.popped = true;
          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12;
            st.pops.push({
              x: b.x,
              y: b.y,
              vx: Math.cos(ang) * 3.2,
              vy: Math.sin(ang) * 3.2,
              color: b.color,
              life: 1,
            });
          }
        }
        st.score += 1;
        st.round += 1;
        setScore(st.score);
        setRound(st.round);
        playSound(st.score % 2 === 0 ? 'laugh' : 'giggle', settings.soundOn);
        if (canvasRef.current && b) {
          const rect = canvasRef.current.getBoundingClientRect();
          triggerBurst(rect.left + (b.x / 720) * rect.width, rect.top + (b.y / 440) * rect.height, {
            word: 'POP! HA HA! 🎈',
            color: b.color,
            emojis: ['🎈', '😂', '⭐', '🎉', '✨'],
            count: 9,
          });
        }

        if (st.round >= LEVEL_CFG[level].rounds) {
          st.running = false;
          setRunning(false);
          const stars = st.mistakes === 0 ? 3 : st.mistakes <= 2 ? 2 : 1;
          setResult({
            stars,
            points: st.score * 20,
            message: `You popped all ${st.score} target balloons!`,
          });
        } else {
          window.setTimeout(() => {
            if (stateRef.current.running) spawnWave(level, true);
          }, 420);
        }
      } else {
        st.mistakes += 1;
        setMistakes(st.mistakes);
        playSound('oops', settings.soundOn);
        speakText(`Try finding ${st.target}`, settings.soundOn);
      }
    },
    [level, settings.soundOn, spawnWave]
  );

  // Keyboard: type the number/letter to pop!
  useEffect(() => {
    const onKey = (e) => {
      if (!stateRef.current.running) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startGame(level);
        }
        return;
      }
      const key = e.key.toUpperCase();
      if (options.includes(key)) {
        handlePopLabel(key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlePopLabel, level, options, startGame]);

  // Canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;

    const render = (now) => {
      const st = stateRef.current;
      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, 440);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(0.65, '#bae6fd');
      sky.addColorStop(1, '#fef9c3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 720, 440);

      // Soft clouds
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      [
        [180, 90, 38],
        [450, 70, 32],
        [630, 150, 42],
      ].forEach(([cx, cy, r]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.8, cy + 8, r * 0.75, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.8, cy + 10, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      });

      // Hero riding a cheerful hot-air balloon basket on the left!
      st.heroBob = Math.sin(now / 650) * 12;
      const hx = 108;
      const hy = 195 + st.heroBob;

      // Hot-air balloon envelope
      const envGrad = ctx.createRadialGradient(hx - 15, hy - 95, 10, hx, hy - 78, 68);
      envGrad.addColorStop(0, '#ffe066');
      envGrad.addColorStop(0.55, '#ff9f1c');
      envGrad.addColorStop(1, '#ff6b6b');
      ctx.fillStyle = envGrad;
      ctx.beginPath();
      ctx.arc(hx, hy - 84, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Stripes
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(hx, hy - 84, 24, 56, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Ropes
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 24, hy - 30);
      ctx.lineTo(hx - 28, hy + 26);
      ctx.moveTo(hx + 24, hy - 30);
      ctx.lineTo(hx + 28, hy + 26);
      ctx.stroke();

      // Hero face peeking above the basket
      drawHeroCircle(ctx, photoImage, hx, hy + 4, 30, { borderColor: '#ffffff', borderWidth: 4 });

      // Woven basket
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(hx - 34, hy + 22, 68, 42, 10);
      ctx.fill();
      ctx.stroke();

      // Target speech bubble next to hero
      if (st.running) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#3a86ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(hx - 48, hy + 78, 96, 56, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('POP:', hx, hy + 96);
        ctx.font = 'bold 30px sans-serif';
        ctx.fillStyle = '#e11d48';
        ctx.fillText(st.target, hx, hy + 124);
      }

      // Floating balloons
      st.balloons.forEach((b) => {
        if (b.popped) return;
        if (st.running) {
          b.y -= b.speed;
          if (b.y < -55) b.y = 475;
        }
        const bx = b.x + Math.sin(now / 520 + b.wobble) * 10;

        // String
        ctx.strokeStyle = 'rgba(71,85,105,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, b.y + b.r * 1.08);
        ctx.quadraticCurveTo(bx - 10, b.y + b.r + 28, bx + 5, b.y + b.r + 58);
        ctx.stroke();

        // Balloon body
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(bx, b.y, b.r * 0.92, b.r * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();

        // Shine highlight
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.ellipse(bx - 14, b.y - 14, 9, 15, -0.45, 0, Math.PI * 2);
        ctx.fill();

        // Label
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, bx, b.y + 2);
      });

      // Pop particles
      st.pops = st.pops.filter((p) => p.life > 0);
      st.pops.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.045;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (!st.running && !result) {
        ctx.fillStyle = 'rgba(15,23,42,0.28)';
        ctx.fillRect(0, 0, 720, 440);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Pop the Right Balloon!', 380, 208);
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('Tap balloons or press Start!', 380, 248);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [photoImage, result]);

  const handleCanvasPointer = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!stateRef.current.running) {
      startGame(level);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 720;
    const y = ((e.clientY - rect.top) / rect.height) * 440;
    const hit = stateRef.current.balloons.find((b) => !b.popped && Math.hypot(x - b.x, y - b.y) < b.r * 1.45);
    if (hit) {
      handlePopLabel(hit.label);
    } else if (Math.hypot(x - 108, y - 160) < 80) {
      // Tap the hero balloon basket for a surprise giggle!
      playSound('laugh', settings.soundOn);
      triggerBurst(e.clientX, e.clientY, {
        word: 'WHEEE! 😂',
        color: '#ff9f1c',
        emojis: ['🎈', '😂', '☁️', '⭐'],
        count: 8,
      });
    }
  };

  return (
    <GameShell
      gameId="balloon-pop"
      level={level}
      onLevelChange={(lvl) => setLevel(lvl)}
      onPlayAgain={() => startGame(level)}
      result={result}
      extraInstruction={running ? `Pop the balloon with "${target}"!` : 'Pop the floating balloon with the number or letter asked for!'}
    >
      <FunnyBurst bursts={bursts} />
      <div className="hud-row">
        <span className="hud-pill accent">🎈 Pop: {running ? target : '?'}</span>
        <span className="hud-pill">⭐ Score: {round} / {cfg.rounds}</span>
        {running && (
          <button
            type="button"
            className="btn btn-white btn-sm"
            onClick={() => speakText(`Pop ${target}!`, true)}
          >
            🔊 Say Again
          </button>
        )}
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

      {!running && !result ? (
        <button type="button" className="btn btn-mint btn-lg" onClick={() => startGame(level)}>
          ▶️ Start Balloon Pop!
        </button>
      ) : (
        <div className="touch-controls">
          {options.map((label) => (
            <button
              key={label}
              type="button"
              className="touch-btn"
              onClick={() => handlePopLabel(label)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </GameShell>
  );
}
