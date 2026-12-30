import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { playClimbSound, playSound, speakText } from '../utils/audio';

// Inspired directly by the sleek dark-city stacked-blocks flying arcade style!
const W = 420;
const H = 620;
const BLOCK_COLORS = ['#facc15', '#2dd4bf', '#fb7185', '#f59e0b', '#a78bfa', '#84cc16', '#38bdf8'];

const LEVEL_CFG = {
  easy: { gravity: 0.34, jump: -6.9, speed: 2.35, gap: 195, spawnDist: 235 },
  medium: { gravity: 0.4, jump: -7.5, speed: 3.0, gap: 165, spawnDist: 215 },
  hard: { gravity: 0.46, jump: -8.0, speed: 3.65, gap: 145, spawnDist: 198 },
};

function makePillar(x, gap, speedLevel) {
  const minTop = 78;
  const maxTop = H - gap - 138;
  const topH = minTop + Math.random() * Math.max(40, maxTop - minTop);
  const blocksTop = [];
  const blocksBot = [];
  const bh = 34;

  let y = topH;
  while (y > -bh) {
    y -= bh;
    blocksTop.push({
      y,
      h: bh - 2,
      w: 56 + (Math.random() < 0.35 ? 10 : 0),
      color: BLOCK_COLORS[Math.floor(Math.random() * BLOCK_COLORS.length)],
    });
  }

  let by = topH + gap;
  while (by < H - 56) {
    blocksBot.push({
      y: by,
      h: bh - 2,
      w: 56 + (Math.random() < 0.35 ? 10 : 0),
      color: BLOCK_COLORS[Math.floor(Math.random() * BLOCK_COLORS.length)],
    });
    by += bh;
  }

  return {
    x,
    w: 66,
    topH,
    botY: topH + gap,
    blocksTop,
    blocksBot,
    scored: false,
    speedLevel,
  };
}

export function GopalFlightGame() {
  const { settings, bestScores, getGamePhotoImage, saveScore } = useAuth();
  const photoImage = getGamePhotoImage('gopal-flight');
  const { bursts, triggerBurst } = useFunnyBurst();

  const [level, setLevel] = useState(settings.difficulty || 'easy');
  const [phase, setPhase] = useState('ready'); // ready | playing | gameover | paused
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [sfxOn, setSfxOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);

  const canvasRef = useRef(null);
  const musicRef = useRef(null);
  const stRef = useRef({
    py: H * 0.46,
    vy: 0,
    tilt: 0,
    pillars: [],
    scroll: 0,
    score: 0,
    phase: 'ready',
    stars: Array.from({ length: 24 }).map((_, i) => ({
      x: (i * 53) % W,
      y: 25 + ((i * 71) % 260),
      r: 1 + (i % 2),
    })),
    flash: 0,
  });

  useEffect(() => {
    const saved = bestScores['gopal-flight']?.bestPoints || 0;
    setBest((prev) => Math.max(prev, saved));
  }, [bestScores]);

  // Cheerful optional arcade background beat
  useEffect(() => {
    if (!musicOn || phase !== 'playing') {
      if (musicRef.current) {
        window.clearInterval(musicRef.current);
        musicRef.current = null;
      }
      return;
    }
    const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
    let idx = 0;
    musicRef.current = window.setInterval(() => {
      if (settings.soundOn && sfxOn) {
        playSound('click', false);
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          if (!window.__gwMusicCtx) window.__gwMusicCtx = new AC();
          const ctx = window.__gwMusicCtx;
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(notes[idx % notes.length], ctx.currentTime);
          g.gain.setValueAtTime(0.035, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.24);
        } catch {
          // ignore
        }
      }
      idx++;
    }, 280);
    return () => {
      if (musicRef.current) window.clearInterval(musicRef.current);
    };
  }, [musicOn, phase, settings.soundOn, sfxOn]);

  const startFlight = useCallback(() => {
    const cfg = LEVEL_CFG[level];
    stRef.current = {
      ...stRef.current,
      py: H * 0.44,
      vy: cfg.jump * 0.72,
      tilt: -0.25,
      pillars: [
        makePillar(W + 60, cfg.gap, level),
        makePillar(W + 60 + cfg.spawnDist, cfg.gap, level),
      ],
      score: 0,
      phase: 'playing',
      flash: 0,
    };
    setScore(0);
    setPhase('playing');
    if (sfxOn && settings.soundOn) playClimbSound('flap', true);
    speakText(`Fly ${settings.heroName}!`, sfxOn && settings.soundOn);
  }, [level, settings.heroName, settings.soundOn, sfxOn]);

  const endFlight = useCallback(
    (finalScore) => {
      const st = stRef.current;
      st.phase = 'gameover';
      st.flash = 10;
      setPhase('gameover');
      setBest((prev) => Math.max(prev, finalScore));
      if (sfxOn && settings.soundOn) playSound('boing', true);

      const stars = finalScore >= 12 ? 3 : finalScore >= 6 ? 2 : finalScore >= 2 ? 1 : 0;
      saveScore('gopal-flight', level, stars, finalScore).catch(() => {});

      if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        triggerBurst(rect.left + rect.width * 0.28, rect.top + (st.py / H) * rect.height, {
          word: finalScore >= 6 ? 'WOOHOO! 😂' : 'BOING! 😜',
          color: '#84cc16',
          emojis: ['😂', '🚀', '⭐', '💨'],
          count: 8,
        });
      }
    },
    [level, saveScore, settings.soundOn, sfxOn, triggerBurst]
  );

  const flap = useCallback(() => {
    const st = stRef.current;
    if (st.phase === 'ready' || st.phase === 'gameover') {
      startFlight();
      return;
    }
    if (st.phase === 'paused') return;
    st.vy = LEVEL_CFG[level].jump;
    if (sfxOn && settings.soundOn) playClimbSound('flap', true);
  }, [level, settings.soundOn, sfxOn, startFlight]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        flap();
      } else if (e.key.toLowerCase() === 'p') {
        setPhase((cur) => {
          if (cur === 'playing') {
            stRef.current.phase = 'paused';
            return 'paused';
          }
          if (cur === 'paused') {
            stRef.current.phase = 'playing';
            return 'playing';
          }
          return cur;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flap]);

  useEffect(() => {
    setPhase('ready');
    stRef.current.phase = 'ready';
    stRef.current.py = H * 0.45;
    stRef.current.vy = 0;
    stRef.current.tilt = 0;
    stRef.current.pillars = [];
    setScore(0);
  }, [level]);

  // Main render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    const playerX = 112;
    const cardSize = 58;

    const render = (now) => {
      const st = stRef.current;
      const cfg = LEVEL_CFG[level];

      if (st.phase === 'playing') {
        st.scroll += cfg.speed;
        st.vy += cfg.gravity;
        st.py += st.vy;
        st.tilt = Math.max(-0.42, Math.min(0.62, st.vy * 0.055));

        const lastP = st.pillars[st.pillars.length - 1];
        if (!lastP || lastP.x < W - cfg.spawnDist) {
          st.pillars.push(makePillar(W + 30, cfg.gap, level));
        }

        st.pillars.forEach((p) => {
          p.x -= cfg.speed;
          if (!p.scored && p.x + p.w < playerX) {
            p.scored = true;
            st.score += 1;
            setScore(st.score);
            if (sfxOn && settings.soundOn) {
              playSound(st.score % 5 === 0 ? 'laugh' : 'giggle', true);
            }
            if (st.score % 5 === 0 && canvasRef.current) {
              const rect = canvasRef.current.getBoundingClientRect();
              triggerBurst(rect.left + rect.width * 0.5, rect.top + 110, {
                word: `HA HA! ${st.score}! 🔥`,
                color: '#84cc16',
                emojis: ['😂', '⭐', '🎉'],
                count: 7,
              });
            }
          }

          // Collision check with forgiving hitbox
          const half = cardSize * 0.41;
          const overlapX = playerX + half > p.x + 4 && playerX - half < p.x + p.w - 4;
          if (overlapX && (st.py - half < p.topH || st.py + half > p.botY)) {
            endFlight(st.score);
          }
        });
        st.pillars = st.pillars.filter((p) => p.x + p.w > -20);

        if (st.py + cardSize * 0.42 >= H - 56 || st.py - cardSize * 0.42 < 0) {
          st.py = Math.max(cardSize * 0.42, Math.min(H - 56 - cardSize * 0.42, st.py));
          endFlight(st.score);
        }
      } else if (st.phase === 'ready') {
        st.py = H * 0.46 + Math.sin(now / 360) * 14;
        st.tilt = Math.sin(now / 360) * 0.14;
        st.scroll += 0.9;
      }

      if (st.flash > 0) st.flash -= 1;

      // Dark teal night sky matching Sameer Flight aesthetic!
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.45, '#1e3a4c');
      sky.addColorStop(0.85, '#335c67');
      sky.addColorStop(1, '#588157');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Stars
      ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
      st.stars.forEach((s) => {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Glowing crescent moon
      ctx.save();
      ctx.fillStyle = '#fde68a';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(W - 86, 128, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e3a4c';
      ctx.beginPath();
      ctx.arc(W - 72, 122, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Soft rolling hills
      ctx.fillStyle = '#2d4f58';
      ctx.beginPath();
      ctx.moveTo(0, H - 56);
      for (let x = 0; x <= W; x += 28) {
        ctx.lineTo(x, H - 180 - Math.sin((x + st.scroll * 0.2) * 0.015) * 32);
      }
      ctx.lineTo(W, H - 56);
      ctx.closePath();
      ctx.fill();

      // City skyline silhouettes with warm windows
      const bScroll = (st.scroll * 0.45) % 420;
      const buildings = [
        [0, 120, 48], [56, 175, 42], [108, 138, 52], [172, 200, 44],
        [228, 125, 58], [298, 165, 44], [352, 145, 56],
      ];
      [-420, 0, 420].forEach((offset) => {
        buildings.forEach(([bx, bh, bw]) => {
          const rx = bx + offset - bScroll;
          ctx.fillStyle = '#1f363d';
          ctx.fillRect(rx, H - 56 - bh, bw, bh);
          ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
          for (let wy = H - 56 - bh + 16; wy < H - 78; wy += 24) {
            ctx.fillRect(rx + 9, wy, 7, 10);
            ctx.fillRect(rx + bw - 16, wy, 7, 10);
          }
        });
      });

      // Stacked colourful block pillars
      st.pillars.forEach((p) => {
        p.blocksTop.forEach((b) => {
          ctx.fillStyle = b.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(p.x + (p.w - b.w) / 2, b.y, b.w, b.h, 4);
          ctx.fill();
          ctx.stroke();
        });
        // Neon lime top cap
        ctx.fillStyle = '#a3e635';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.fillRect(p.x - 4, p.topH - 12, p.w + 8, 12);
        ctx.strokeRect(p.x - 4, p.topH - 12, p.w + 8, 12);

        p.blocksBot.forEach((b) => {
          ctx.fillStyle = b.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(p.x + (p.w - b.w) / 2, b.y, b.w, b.h, 4);
          ctx.fill();
          ctx.stroke();
        });
        // Neon lime bottom cap
        ctx.fillStyle = '#a3e635';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.fillRect(p.x - 4, p.botY, p.w + 8, 12);
        ctx.strokeRect(p.x - 4, p.botY, p.w + 8, 12);
      });

      // Ground strip with road dashes
      ctx.fillStyle = '#d4a373';
      ctx.fillRect(0, H - 56, W, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, H - 42, W, 42);
      ctx.fillStyle = '#a3e635';
      const dashX = st.scroll % 44;
      for (let x = -44; x < W + 44; x += 44) {
        ctx.fillRect(x - dashX, H - 23, 24, 5);
      }

      // Gopal's tilted square photo card with glowing lime border!
      ctx.save();
      ctx.translate(playerX, st.py);
      ctx.rotate(st.tilt);
      ctx.shadowColor = '#a3e635';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.roundRect(-cardSize / 2 - 4, -cardSize / 2 - 4, cardSize + 8, cardSize + 8, 12);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.roundRect(-cardSize / 2, -cardSize / 2, cardSize, cardSize, 9);
      ctx.clip();
      if (photoImage && photoImage.complete && photoImage.naturalWidth > 0) {
        ctx.drawImage(photoImage, -cardSize / 2, -cardSize / 2, cardSize, cardSize);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-cardSize / 2, -cardSize / 2, cardSize, cardSize);
        ctx.font = '32px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('😄', 0, 2);
      }
      ctx.restore();

      // Big crisp center score
      if (st.phase === 'playing') {
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 8;
        ctx.fillText(String(st.score), W / 2, 74);
        ctx.shadowBlur = 0;
      }

      // Overlay for Ready / Game Over / Paused
      if (st.phase === 'ready' || st.phase === 'gameover' || st.phase === 'paused') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(42, H * 0.25, W - 84, 185, 20);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#a3e635';
        ctx.font = '900 14px sans-serif';
        ctx.fillText(settings.heroName.toUpperCase(), W / 2, H * 0.25 + 42);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 32px sans-serif';
        const heading =
          st.phase === 'gameover'
            ? 'GAME OVER'
            : st.phase === 'paused'
            ? 'PAUSED'
            : `${settings.heroName.toUpperCase()} FLIGHT`;
        ctx.fillText(heading, W / 2, H * 0.25 + 88);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px sans-serif';
        const sub =
          st.phase === 'gameover'
            ? `${settings.heroName}, your score: ${st.score} (Best: ${Math.max(best, st.score)})`
            : 'Tap, click, or press Space to fly!';
        ctx.fillText(sub, W / 2, H * 0.25 + 124);

        ctx.fillStyle = '#a3e635';
        ctx.font = '900 13px sans-serif';
        ctx.fillText(
          st.phase === 'gameover' ? 'TAP OR PRESS SPACE TO FLY AGAIN' : 'TAP ANYWHERE TO START',
          W / 2,
          H * 0.25 + 158
        );
      }

      // Hint at bottom
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('SPACE / CLICK / TAP TO FLY', 14, H - 18);

      if (st.flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${st.flash * 0.05})`;
        ctx.fillRect(0, 0, W, H);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [best, endFlight, level, photoImage, settings.heroName, settings.soundOn, sfxOn, triggerBurst]);

  return (
    <GameShell
      gameId="gopal-flight"
      level={level}
      onLevelChange={(lvl) => setLevel(lvl)}
      onPlayAgain={startFlight}
      result={null}
      extraInstruction={`Tap, click, or press Space to fly ${settings.heroName} through the colourful blocks!`}
    >
      <FunnyBurst bursts={bursts} />

      <div
        style={{
          width: '100%',
          maxWidth: 460,
          background: '#0b1220',
          borderRadius: 28,
          padding: 16,
          border: '3px solid #334155',
          boxShadow: '0 22px 48px rgba(15,23,42,0.45)',
          color: '#f8fafc',
        }}
      >
        {/* Sleek Sameer-Flight-style top HUD */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
            padding: '0 4px',
            fontWeight: 900,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                background: '#a3e635',
                color: '#0f172a',
                borderRadius: 10,
                padding: '4px 9px',
                fontSize: '0.9rem',
              }}
            >
              GF
            </span>
            <span style={{ letterSpacing: '0.04em', fontSize: '1.08rem' }}>
              {settings.heroName.toUpperCase()} <span style={{ color: '#a3e635' }}>FLIGHT</span>
            </span>
          </div>
          <div style={{ display: 'flex', gap: 12, fontSize: '0.92rem' }}>
            <span>
              <small style={{ color: '#94a3b8' }}>SCORE</small> {String(score).padStart(2, '0')}
            </span>
            <span>
              <small style={{ color: '#94a3b8' }}>BEST</small> {String(best).padStart(2, '0')}
            </span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={flap}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            borderRadius: 18,
            cursor: 'pointer',
            touchAction: 'none',
            border: '2px solid #1e293b',
          }}
        />

        {/* Arcade bottom bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginTop: 12,
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#a3e635', color: '#0f172a', boxShadow: '0 4px 0 #65a30d' }}
            onClick={startFlight}
          >
            {phase === 'gameover' ? '🔄 Fly Again' : '🚀 Fly!'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#1e293b', color: '#f8fafc', boxShadow: '0 4px 0 #0f172a' }}
            onClick={() =>
              setPhase((cur) => {
                if (cur === 'playing') {
                  stRef.current.phase = 'paused';
                  return 'paused';
                }
                if (cur === 'paused') {
                  stRef.current.phase = 'playing';
                  return 'playing';
                }
                return cur;
              })
            }
          >
            {phase === 'paused' ? '▶️ Resume' : '⏸️ Pause'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#1e293b', color: sfxOn ? '#a3e635' : '#94a3b8', boxShadow: '0 4px 0 #0f172a' }}
            onClick={() => setSfxOn((s) => !s)}
          >
            {sfxOn ? 'SFX ON' : 'SFX OFF'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#1e293b', color: musicOn ? '#a3e635' : '#94a3b8', boxShadow: '0 4px 0 #0f172a' }}
            onClick={() => setMusicOn((m) => !m)}
          >
            {musicOn ? 'MUSIC ON' : 'MUSIC OFF'}
          </button>
        </div>
      </div>
    </GameShell>
  );
}
