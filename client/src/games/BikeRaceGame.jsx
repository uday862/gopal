import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { drawHeroCircle, drawStar } from '../utils/canvas';
import { playSound, speakText } from '../utils/audio';

const LEVEL_CFG = {
  easy: { speed: 4.0, spawnEvery: 52, duration: 22, lanes: 3 },
  medium: { speed: 5.5, spawnEvery: 38, duration: 26, lanes: 3 },
  hard: { speed: 7.2, spawnEvery: 28, duration: 30, lanes: 3 },
};

const LANE_X = [230, 360, 490];

export function BikeRaceGame() {
  const { settings, getGamePhotoImage } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();
  const photoImage = getGamePhotoImage('bike-race');
  const [level, setLevel] = useState(settings.difficulty || 'easy');
  const [starsCollected, setStarsCollected] = useState(0);
  const [bumps, setBumps] = useState(0);
  const [timeLeft, setTimeLeft] = useState(LEVEL_CFG[level].duration);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);

  const canvasRef = useRef(null);
  const stRef = useRef({
    lane: 1,
    bikeX: LANE_X[1],
    items: [], // { lane, y, kind: 'cone'|'star', done }
    frame: 0,
    roadOffset: 0,
    stars: 0,
    bumps: 0,
    running: false,
    wobble: 0,
  });

  const startGame = useCallback(
    (lvl = level) => {
      setStarsCollected(0);
      setBumps(0);
      setTimeLeft(LEVEL_CFG[lvl].duration);
      setResult(null);
      setRunning(true);
      stRef.current = {
        lane: 1,
        bikeX: LANE_X[1],
        items: [],
        frame: 0,
        roadOffset: 0,
        stars: 0,
        bumps: 0,
        running: true,
        wobble: 0,
      };
      speakText('Go! Dodge the cones and grab stars!', settings.soundOn);
    },
    [level, settings.soundOn]
  );

  useEffect(() => {
    setRunning(false);
    setResult(null);
    setTimeLeft(LEVEL_CFG[level].duration);
    stRef.current.running = false;
  }, [level]);

  const moveLane = useCallback(
    (dir) => {
      const st = stRef.current;
      if (!st.running) return;
      const next = Math.max(0, Math.min(2, st.lane + dir));
      if (next !== st.lane) {
        st.lane = next;
        playSound('click', settings.soundOn);
      }
    },
    [settings.soundOn]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        moveLane(1);
      } else if (!stRef.current.running && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        startGame(level);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, moveLane, startGame]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          stRef.current.running = false;
          setRunning(false);
          const s = stRef.current;
          const stars = s.bumps === 0 && s.stars >= 5 ? 3 : s.bumps <= 2 && s.stars >= 2 ? 2 : 1;
          setResult({
            stars,
            points: s.stars * 20 - s.bumps * 5,
            message: `You grabbed ${s.stars} stars with ${s.bumps} cone bumps!`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;

    const render = () => {
      const st = stRef.current;
      const cfg = LEVEL_CFG[level];

      if (st.running) {
        st.frame += 1;
        st.roadOffset = (st.roadOffset + cfg.speed) % 60;
        st.bikeX += (LANE_X[st.lane] - st.bikeX) * 0.22;
        if (st.wobble > 0) st.wobble -= 1;

        if (st.frame % cfg.spawnEvery === 0) {
          const isStar = Math.random() < 0.48;
          const lane = Math.floor(Math.random() * 3);
          st.items.push({ lane, x: LANE_X[lane], y: -35, kind: isStar ? 'star' : 'cone', done: false });
        }

        st.items.forEach((it) => {
          it.y += cfg.speed;
          if (!it.done && Math.abs(it.y - 345) < 42 && Math.abs(it.x - st.bikeX) < 46) {
            it.done = true;
            if (it.kind === 'star') {
              st.stars += 1;
              setStarsCollected(st.stars);
              playSound('giggle', settings.soundOn);
              if (canvasRef.current) {
                const rect = canvasRef.current.getBoundingClientRect();
                triggerBurst(rect.left + (it.x / 720) * rect.width, rect.top + (it.y / 440) * rect.height, {
                  word: 'YAY! ⭐',
                  color: '#f59e0b',
                  emojis: ['⭐', '😂', '✨'],
                  count: 6,
                });
              }
            } else {
              st.bumps += 1;
              st.wobble = 18;
              setBumps(st.bumps);
              playSound('boing', settings.soundOn);
              if (canvasRef.current) {
                const rect = canvasRef.current.getBoundingClientRect();
                triggerBurst(rect.left + (it.x / 720) * rect.width, rect.top + (it.y / 440) * rect.height, {
                  word: 'BOING! 🚧',
                  color: '#ef4444',
                  emojis: ['😂', '🚧', '💨'],
                  count: 6,
                });
              }
            }
          }
        });
        st.items = st.items.filter((it) => !it.done && it.y < 490);
      }

      // Grass sides
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, 0, 720, 440);
      // Trees scrolling along edges
      ctx.fillStyle = '#16a34a';
      for (let ty = -60 + (st.roadOffset * 1.5); ty < 500; ty += 90) {
        ctx.beginPath();
        ctx.arc(70, ty, 28, 0, Math.PI * 2);
        ctx.arc(650, ty + 30, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Road asphalt
      ctx.fillStyle = '#475569';
      ctx.fillRect(150, 0, 420, 440);
      // White side lines
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(160, 0, 8, 440);
      ctx.fillRect(552, 0, 8, 440);

      // Dashed lane dividers
      ctx.fillStyle = '#fde047';
      for (let y = -60 + st.roadOffset; y < 480; y += 60) {
        ctx.fillRect(292, y, 6, 34);
        ctx.fillRect(422, y, 6, 34);
      }

      // Items (cones & stars)
      st.items.forEach((it) => {
        if (it.kind === 'star') {
          drawStar(ctx, it.x, it.y, 24, 11, '#fde047', '#d97706');
        } else {
          // Orange traffic cone
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(it.x, it.y - 26);
          ctx.lineTo(it.x - 22, it.y + 20);
          ctx.lineTo(it.x + 22, it.y + 20);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(it.x - 12, it.y - 4, 24, 7);
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(it.x - 26, it.y + 18, 52, 8);
        }
      });

      // Bike + Hero rider
      const shake = st.wobble > 0 ? Math.sin(st.wobble * 1.4) * 8 : 0;
      const bx = st.bikeX + shake;
      const by = 345;
      // Wheels
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(bx - 8, by - 36, 16, 30, 6);
      ctx.roundRect(bx - 8, by + 18, 16, 30, 6);
      ctx.fill();
      // Handlebars
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - 28, by - 16);
      ctx.lineTo(bx + 28, by - 16);
      ctx.stroke();
      // Bike frame
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 22, 24, 52, 10);
      ctx.fill();
      // Hero face wearing racing helmet ring
      drawHeroCircle(ctx, photoImage, bx, by - 2, 26, { borderColor: '#fde047', borderWidth: 5 });

      if (!st.running && !result) {
        ctx.fillStyle = 'rgba(15,23,42,0.34)';
        ctx.fillRect(0, 0, 720, 440);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Ready to Ride!', 360, 208);
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('Tap Left or Right to steer!', 360, 248);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [level, photoImage, result, settings.soundOn, triggerBurst]);

  return (
    <GameShell
      gameId="bike-race"
      level={level}
      onLevelChange={(lvl) => setLevel(lvl)}
      onPlayAgain={() => startGame(level)}
      result={result}
    >
      <FunnyBurst bursts={bursts} />
      <div className="hud-row">
        <span className="hud-pill accent">⭐ Stars: {starsCollected}</span>
        <span className="hud-pill">🚧 Bumps: {bumps}</span>
        <span className="hud-pill">⏱️ Finish: {timeLeft}s</span>
      </div>

      <div className="game-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={720}
          height={440}
          className="game-canvas"
          onPointerDown={(e) => {
            if (!running) {
              startGame(level);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            moveLane(relX < 0.5 ? -1 : 1);
          }}
        />
      </div>

      {!running && !result ? (
        <button type="button" className="btn btn-mint btn-lg" onClick={() => startGame(level)}>
          ▶️ Start Bike Race!
        </button>
      ) : (
        <div className="touch-controls">
          <button type="button" className="touch-btn" style={{ minWidth: 150 }} onPointerDown={() => moveLane(-1)}>
            ⬅️ Left
          </button>
          <button type="button" className="touch-btn" style={{ minWidth: 150 }} onPointerDown={() => moveLane(1)}>
            Right ➡️
          </button>
        </div>
      )}
    </GameShell>
  );
}
