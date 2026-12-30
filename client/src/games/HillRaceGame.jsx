import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FunnyBurst } from '../components/FunnyBurst';
import { Confetti } from '../components/Confetti';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { drawHeroCircle, drawRoundedRect } from '../utils/canvas';
import { playClimbSound, playSound, speakText } from '../utils/audio';

const LEVEL_CFG = {
  easy: { baseAmp: 46, maxAmp: 92, drain: 0.022, motor: 0.27, chaserSpeed: 0.68 },
  medium: { baseAmp: 62, maxAmp: 122, drain: 0.032, motor: 0.3, chaserSpeed: 0.8 },
  hard: { baseAmp: 78, maxAmp: 148, drain: 0.044, motor: 0.33, chaserSpeed: 0.92 },
};

function getHillAmp(worldX, cfg) {
  const distFactor = Math.min(1, Math.max(0, worldX - 300) / 8500);
  return cfg.baseAmp + (cfg.maxAmp - cfg.baseAmp) * distFactor;
}

function terrainY(worldX, cfg, baseLine) {
  const flatStart = worldX < 340 ? 0 : Math.min(1, (worldX - 340) / 280);
  const amp = getHillAmp(worldX, cfg);
  const wave =
    Math.sin(worldX * 0.0044) * amp +
    Math.sin(worldX * 0.0102 + 1.2) * (amp * 0.36) +
    Math.sin(worldX * 0.017 + 2.4) * (amp * 0.1) -
    Math.cos(worldX * 0.002) * (amp * 0.22);
  return baseLine - wave * flatStart;
}

function terrainSlope(worldX, cfg, baseLine) {
  const dx = 6;
  return Math.atan2(
    terrainY(worldX + dx, cfg, baseLine) - terrainY(worldX - dx, cfg, baseLine),
    dx * 2
  );
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function spawnPickups(fromX, toX) {
  const items = [];
  for (let x = fromX; x < toX; x += 220) {
    const idx = Math.round(x / 220);
    if (idx % 5 === 0) {
      // Cute marching line of little piggies like the screenshot!
      for (let p = 0; p < 3; p++) {
        items.push({
          x: x + p * 44,
          offsetY: 42,
          kind: 'pig',
          got: false,
        });
      }
    } else if (idx % 4 === 0) {
      items.push({ x, offsetY: 38, kind: 'food', got: false });
    } else if (idx % 3 === 0) {
      items.push({ x, offsetY: 40, kind: 'flag', got: false });
    } else {
      items.push({ x, offsetY: 38, kind: 'heart', got: false });
    }
  }
  return items;
}

function drawOutlinedText(ctx, text, x, y, size, align = 'center', fill = '#ffffff', stroke = '#111827', lw = 5) {
  ctx.save();
  ctx.font = `900 ${size}px "Trebuchet MS", "Arial Black", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawSixHolePedal(ctx, x, y, w, h, label, active) {
  ctx.save();
  const press = active ? 7 : 0;
  // Pedal arm stem
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + w * 0.38, y + h - 8, w * 0.24, 34);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  drawRoundedRect(ctx, x, y + 6, w, h, 10);
  ctx.fill();

  // Metallic plate
  const grad = ctx.createLinearGradient(x, y + press, x, y + h + press);
  grad.addColorStop(0, active ? '#cbd5e1' : '#f1f5f9');
  grad.addColorStop(1, active ? '#94a3b8' : '#cbd5e1');
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, x, y + press, w, h, 10);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#334155';
  ctx.stroke();

  // 6 rubber grip holes (2 rows x 3 cols)
  ctx.fillStyle = '#5c3c20';
  const cols = 3;
  const rows = 2;
  const padX = w * 0.22;
  const padY = h * 0.2;
  const gapX = (w - padX * 2) / (cols - 1);
  const gapY = h * 0.24;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.beginPath();
      ctx.arc(x + padX + c * gapX, y + press + padY + r * gapY, Math.min(w, h) * 0.105, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Embossed label at bottom of pedal
  ctx.font = `900 ${Math.round(Math.min(w * 0.24, 24))}px "Impact", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748b';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.strokeText(label, x + w / 2, y + press + h * 0.78);
  ctx.fillText(label, x + w / 2, y + press + h * 0.78);
  ctx.restore();
}

function drawRingGauge(ctx, cx, cy, r, ratio, label) {
  ctx.save();
  const startA = Math.PI * 0.75;
  const endA = Math.PI * 2.25;

  // Soft translucent circle backing
  ctx.fillStyle = 'rgba(40, 24, 12, 0.28)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // White ring arc
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, endA);
  ctx.stroke();

  // Redline section on right edge
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, endA - 0.62, endA);
  ctx.stroke();

  // Crisp white needle
  const a = startA + (endA - startA) * Math.max(0, Math.min(1, ratio));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18));
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  drawOutlinedText(ctx, label, cx, cy + r * 0.52, Math.round(r * 0.34), 'center', '#ffffff', '#1e293b', 4);
  ctx.restore();
}

export function HillRaceGame() {
  const navigate = useNavigate();
  const { settings, bestScores, photoImage, photoImages, saveScore, updateSettings } = useAuth();
  const { bursts, triggerBurst } = useFunnyBurst();

  const [level] = useState(settings.difficulty || 'easy');
  const [phase, setPhase] = useState('playing'); // playing | paused | over
  const [musicOn, setMusicOn] = useState(false);
  const [soundOn, setSoundOn] = useState(settings.soundOn);
  const [endReason, setEndReason] = useState(null); // flipped | fuel | stop
  const [summary, setSummary] = useState({ meters: 0, pigs: 0, flags: 0, stars: 0 });
  const [showConfetti, setShowConfetti] = useState(false);

  const canvasRef = useRef(null);
  const gasRef = useRef(false);
  const brakeRef = useRef(false);
  const boostRef = useRef(false);
  const soundRef = useRef(soundOn);
  const phaseRef = useRef('playing');
  const pedalRectsRef = useRef({ brake: null, gas: null, icons: {} });
  const activePointersRef = useRef(new Map()); // pointerId -> 'gas' | 'brake'

  soundRef.current = soundOn;
  phaseRef.current = phase;

  const savedBestMeters = Math.round((bestScores['hill-race']?.bestPoints || 0) / 2);

  const createInitialState = useCallback(() => ({
    x: 340,
    y: 260,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    wheelRot: 0,
    frontComp: 0,
    rearComp: 0,
    grounded: true,
    rpm: 0.14,
    boost: 100,
    hp: 100,
    pigs: 0,
    flags: 0,
    airTime: 0,
    lastMilestone: 0,
    emptyFrames: 0,
    chaser1X: 190,
    chaser2X: 90,
    puffs: [],
    pickups: spawnPickups(520, 2600),
    spawnedUpTo: 2600,
    faceIdx: 0,
    camShake: 0,
    bestMeters: savedBestMeters,
    activeBoostFrames: 0,
  }), [savedBestMeters]);

  const stRef = useRef(createInitialState());

  const restartRace = useCallback(() => {
    gasRef.current = false;
    brakeRef.current = false;
    boostRef.current = false;
    stRef.current = createInitialState();
    setEndReason(null);
    setShowConfetti(false);
    setPhase('playing');
    if (soundRef.current) {
      playSound('honk', true);
      speakText(`Let's go ${settings.heroName}!`, true);
    }
  }, [createInitialState, settings.heroName]);

  const triggerGameOver = useCallback(
    (reason) => {
      if (phaseRef.current === 'over') return;
      phaseRef.current = 'over';
      setPhase('over');
      setEndReason(reason);
      gasRef.current = false;
      brakeRef.current = false;
      boostRef.current = false;

      const st = stRef.current;
      st.camShake = 14;
      const meters = Math.max(0, Math.round((st.x - 340) / 10));
      const starReward = meters >= 300 ? 3 : meters >= 120 ? 2 : meters >= 35 ? 1 : 0;
      setSummary({ meters, pigs: st.pigs, flags: st.flags, stars: starReward });

      saveScore('hill-race', level, starReward, meters * 2 + st.pigs * 5 + st.flags * 10).catch(() => {});

      if (reason === 'flipped') {
        playClimbSound('slip', soundRef.current);
        triggerBurst(window.innerWidth / 2, window.innerHeight * 0.44, {
          word: 'OOPS! FLIPPED! 😂',
          color: '#ef4444',
          emojis: ['😂', '🙃', '💨', '🚗'],
          count: 10,
        });
      } else if (reason === 'fuel') {
        playSound('boing', soundRef.current);
        triggerBurst(window.innerWidth / 2, window.innerHeight * 0.44, {
          word: 'OUT OF ENERGY! 😅',
          color: '#f59e0b',
          emojis: ['❤️', '🍲', '😂'],
          count: 8,
        });
      } else {
        playSound('laugh', soundRef.current);
        setShowConfetti(true);
      }
    },
    [level, saveScore, triggerBurst]
  );

  // Keyboard support
  useEffect(() => {
    const kd = (e) => {
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        gasRef.current = true;
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        brakeRef.current = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        boostRef.current = true;
      } else if (e.key.toLowerCase() === 'p') {
        setPhase((cur) => (cur === 'playing' ? 'paused' : cur === 'paused' ? 'playing' : cur));
      } else if (e.key === 'Escape') {
        navigate('/');
      }
    };
    const ku = (e) => {
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') gasRef.current = false;
      else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') brakeRef.current = false;
      else if (e.key === ' ' || e.key === 'ArrowUp') boostRef.current = false;
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, [navigate]);

  // Background music beat
  useEffect(() => {
    if (!musicOn || phase !== 'playing') return undefined;
    const notes = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 392.0];
    let idx = 0;
    const id = window.setInterval(() => {
      if (!soundRef.current) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!window.__hrFullCtx) window.__hrFullCtx = new AC();
        const ctx = window.__hrFullCtx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[idx % notes.length], ctx.currentTime);
        g.gain.setValueAtTime(0.028, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      } catch {
        // ignore
      }
      idx++;
    }, 240);
    return () => window.clearInterval(id);
  }, [musicOn, phase]);

  // Full-screen Canvas Render + Realistic 2-Wheel Suspension Physics
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    let tick = 0;
    const variantKeys = ['running', 'bench', 'krishna-close', 'krishna-full'];
    const wheelBase = 34;
    const wheelRadius = 18;
    const restRide = 30;

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const render = () => {
      tick += 1;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const baseLine = H * 0.56;
      const st = stRef.current;
      const c = LEVEL_CFG[level] || LEVEL_CFG.easy;

      if (phaseRef.current === 'playing') {
        const throttle = gasRef.current || brakeRef.current || boostRef.current;
        if (st.hp > 0) {
          st.hp = Math.max(0, st.hp - c.drain * (throttle ? 1.35 : 0.45));
        }

        const hasEnergy = st.hp > 0.2;
        const boosting = hasEnergy && (boostRef.current || st.activeBoostFrames > 0) && st.boost > 2;
        if (st.activeBoostFrames > 0) st.activeBoostFrames -= 1;

        if (st.grounded) {
          const slope = terrainSlope(st.x, c, baseLine);
          if (hasEnergy && gasRef.current) {
            st.vx += c.motor + (boosting ? 0.14 : 0);
            st.rpm = Math.min(1, st.rpm + 0.042);
            st.angVel -= 0.0042;
            if (tick % 3 === 0) {
              st.puffs.push({
                x: st.x - Math.cos(st.angle) * wheelBase,
                y: st.y + Math.sin(-st.angle) * wheelBase + 20,
                r: 5 + Math.random() * 5,
                life: 1,
                color: boosting ? '#fde047' : 'rgba(255,255,255,0.65)',
              });
            }
          } else if (hasEnergy && brakeRef.current) {
            st.vx -= c.motor * 0.92;
            st.rpm = Math.max(0.18, st.rpm - 0.032);
            st.angVel += 0.004;
          } else {
            st.rpm = Math.max(0.12, st.rpm - 0.03);
          }

          if (boosting) {
            st.boost = Math.max(0, st.boost - 0.65);
            st.vx += 0.12;
          } else {
            st.boost = Math.min(100, st.boost + 0.18);
          }

          st.vx += Math.sin(slope) * 0.26;
          st.vx *= 0.976;
        } else {
          st.airTime += 1;
          if (gasRef.current) {
            st.angVel -= 0.004;
            st.rpm = Math.min(1, st.rpm + 0.03);
          } else if (brakeRef.current) {
            st.angVel += 0.0045;
          }
          st.vx *= 0.996;
        }

        st.vx = Math.max(-4.5, Math.min(12.2, st.vx));
        st.x = Math.max(110, st.x + st.vx);

        // Two-wheel ground height sampling
        const cosA = Math.cos(st.angle);
        const rearWX = st.x - cosA * wheelBase;
        const frontWX = st.x + cosA * wheelBase;
        const rearG = terrainY(rearWX, c, baseLine);
        const frontG = terrainY(frontWX, c, baseLine);
        const targetSlope = Math.atan2(frontG - rearG, frontWX - rearWX);

        st.vy += 0.4;
        st.y += st.vy;

        const targetY = (rearG + frontG) / 2 - restRide;
        if (st.y >= targetY) {
          if (!st.grounded && st.vy > 4.2) {
            const imp = Math.min(10, st.vy * 0.68);
            st.frontComp = imp;
            st.rearComp = imp;
            st.camShake = Math.min(9, st.vy * 0.55);
            if (st.airTime > 28) playSound('boing', soundRef.current);
            st.airTime = 0;
          }
          st.y = targetY;
          st.vy = Math.min(0, st.vy * -0.1);
          st.grounded = true;

          const diff = Math.abs(normalizeAngle(st.angle - targetSlope));
          if (diff > 1.75) {
            triggerGameOver('flipped');
          } else {
            st.angVel += normalizeAngle(targetSlope - st.angle) * 0.22;
            st.angVel *= 0.76;
          }
        } else {
          st.grounded = false;
          st.angVel *= 0.965;
        }

        st.angle = normalizeAngle(st.angle + st.angVel);
        st.frontComp *= 0.82;
        st.rearComp *= 0.82;
        st.wheelRot += st.vx * 0.1;

        // Infinite procedural pickups
        if (st.x + 1700 > st.spawnedUpTo) {
          const nextTo = st.spawnedUpTo + 1800;
          st.pickups.push(...spawnPickups(st.spawnedUpTo, nextTo));
          st.spawnedUpTo = nextTo;
          st.pickups = st.pickups.filter((p) => !p.got && p.x > st.x - 650);
        }

        st.pickups.forEach((p) => {
          const py = terrainY(p.x, c, baseLine) - p.offsetY;
          if (!p.got && Math.hypot(p.x - st.x, py - st.y) < 68) {
            p.got = true;
            if (p.kind === 'pig') {
              st.pigs += 1;
              playSound('giggle', soundRef.current);
            } else if (p.kind === 'flag') {
              st.flags += 1;
              playSound('star', soundRef.current);
            } else if (p.kind === 'food') {
              st.hp = Math.min(100, st.hp + 38);
              st.boost = 100;
              st.activeBoostFrames = 45;
              st.faceIdx = (st.faceIdx + 1) % variantKeys.length;
              playSound('laugh', soundRef.current);
              triggerBurst(W * 0.42, H * 0.42, {
                word: 'YUM! BOOST! 🍲',
                color: '#22c55e',
                emojis: ['🍲', '😂', '⚡'],
                count: 8,
              });
            } else {
              st.hp = Math.min(100, st.hp + 25);
              playSound('correct', soundRef.current);
            }
          }
        });

        // Endless milestone celebration every 100m
        const meters = Math.max(0, Math.round((st.x - 340) / 10));
        if (meters >= st.lastMilestone + 100) {
          st.lastMilestone += 100;
          playClimbSound('checkpoint', soundRef.current);
          playSound('laugh', soundRef.current);
          triggerBurst(W / 2, H * 0.25, {
            word: `${st.lastMilestone}m! HA HA! 🎉`,
            color: '#facc15',
            emojis: ['👑', '😂', '🎉', '⭐'],
            count: 9,
          });
        }

        // Chaser bikes following endlessly behind
        const t1 = Math.max(40, st.x - 140 - Math.sin(tick * 0.03) * 26);
        const t2 = Math.max(10, st.x - 225 - Math.cos(tick * 0.025) * 32);
        st.chaser1X += (t1 - st.chaser1X) * 0.042 * c.chaserSpeed;
        st.chaser2X += (t2 - st.chaser2X) * 0.038 * c.chaserSpeed;

        // End if out of energy and rolled to a stop
        if (st.hp <= 0.1 && Math.abs(st.vx) < 0.25 && st.grounded) {
          st.emptyFrames += 1;
          if (st.emptyFrames > 90) triggerGameOver('fuel');
        } else {
          st.emptyFrames = 0;
        }
      }

      if (st.camShake > 0) st.camShake *= 0.85;
      const shakeX = st.camShake > 0.3 ? (Math.random() - 0.5) * st.camShake : 0;
      const shakeY = st.camShake > 0.3 ? (Math.random() - 0.5) * st.camShake : 0;

      const camX = st.x - W * 0.33 + shakeX;
      const camY = (st.y - (baseLine - restRide)) * 0.48 + shakeY;

      // 1. Crisp light sky blue background
      ctx.fillStyle = '#8ad7ff';
      ctx.fillRect(0, 0, W, H);

      // Fluffy white clouds
      const drawCloud = (cx, cy, s) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 46 * s, 20 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 26 * s, cy + 4 * s, 26 * s, 15 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 28 * s, cy + 4 * s, 28 * s, 15 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx, cy - 12 * s, 24 * s, 16 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let i = 0; i < 4; i++) {
        const cx = (((i * (W * 0.42) - camX * 0.08) % (W * 1.6)) + W * 1.6) % (W * 1.6) - 120;
        drawCloud(cx, 78 + (i % 2) * 58, 1.0 + (i % 2) * 0.3);
      }

      // World layer
      ctx.save();
      ctx.translate(0, -camY);

      // 2. Brown earth hills + vivid lime grass rim
      ctx.beginPath();
      ctx.moveTo(0, H + 300);
      for (let sx = 0; sx <= W + 18; sx += 14) {
        ctx.lineTo(sx, terrainY(camX + sx, c, baseLine));
      }
      ctx.lineTo(W, H + 300);
      ctx.closePath();
      ctx.fillStyle = '#6f4a27';
      ctx.fill();

      // Darker brown dirt spots
      for (let i = Math.floor(camX / 160) - 1; i < Math.floor((camX + W) / 160) + 2; i++) {
        const rx = i * 160 - camX;
        const ry = terrainY(i * 160, c, baseLine) + 64 + (Math.abs(i * 41) % 130);
        const rad = 18 + (Math.abs(i * 17) % 24);
        ctx.fillStyle = '#533519';
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Double-tone grass strip
      ctx.beginPath();
      for (let sx = 0; sx <= W + 18; sx += 12) {
        const gy = terrainY(camX + sx, c, baseLine);
        if (sx === 0) ctx.moveTo(sx, gy);
        else ctx.lineTo(sx, gy);
      }
      ctx.lineWidth = 17;
      ctx.strokeStyle = '#38a116';
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#74e318';
      ctx.stroke();

      // 3. Pickups (march of piggies, yellow flags, biryani bowls, hearts)
      st.pickups.forEach((p) => {
        if (p.got) return;
        const sx = p.x - camX;
        if (sx < -70 || sx > W + 70) return;
        const sy = terrainY(p.x, c, baseLine) - p.offsetY + Math.sin(tick * 0.08 + p.x) * 4;
        ctx.font = p.kind === 'pig' ? '38px sans-serif' : '34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const emo = p.kind === 'pig' ? '🐖' : p.kind === 'flag' ? '🚩' : p.kind === 'food' ? '🍲' : '❤️';
        ctx.fillText(emo, sx, sy);
      });

      // 4. Tire/exhaust puffs
      st.puffs = st.puffs.filter((pf) => pf.life > 0);
      st.puffs.forEach((pf) => {
        pf.x -= 0.9;
        pf.y -= 0.6;
        pf.life -= 0.035;
        ctx.save();
        ctx.globalAlpha = Math.max(0, pf.life * 0.65);
        ctx.fillStyle = pf.color;
        ctx.beginPath();
        ctx.arc(pf.x - camX, pf.y, pf.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 5. Two silly chasers on bikes behind Gopal
      const drawChaser = (wx, bikeColor, variantKey, stickOnly) => {
        const sx = wx - camX;
        if (sx < -100 || sx > W + 100) return;
        const sy = terrainY(wx, c, baseLine) - 18;
        const ang = terrainSlope(wx, c, baseLine);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        [-20, 20].forEach((wx2) => {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(wx2, 12, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(wx2, 12, 5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = bikeColor;
        ctx.fillRect(-20, -2, 40, 12);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(-2, -32);
        ctx.stroke();

        if (stickOnly) {
          ctx.fillStyle = '#111827';
          ctx.beginPath();
          ctx.arc(2, -36, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(6, -37, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const img = photoImages[variantKey] || photoImage;
          drawHeroCircle(ctx, img, 4, -40, 22, { borderColor: '#ffffff', borderWidth: 3 });
        }
        ctx.restore();
      };
      drawChaser(st.chaser2X, '#f59e0b', 'running', true);
      drawChaser(st.chaser1X, '#dc2626', 'krishna-close', false);

      // 6. Gopal's RED JEEP with bobbling real photo head & spoked wheels
      const px = st.x - camX;
      ctx.save();
      ctx.translate(px, st.y);
      ctx.rotate(st.angle);

      // Rear antenna
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-48, -16);
      ctx.lineTo(-56, -70);
      ctx.stroke();

      // Bobbling photo head
      const bob = Math.sin(tick * 0.25) * (Math.abs(st.vx) > 0.5 ? 2.5 : 0.8);
      const faceImg = photoImages[variantKeys[st.faceIdx]] || photoImage;
      drawHeroCircle(ctx, faceImg, 2, -40 + bob, 27, { borderColor: '#ffffff', borderWidth: 4 });

      // Red jeep body
      ctx.fillStyle = '#e11d2a';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-52, -18, 104, 34, 10);
      ctx.fill();
      ctx.stroke();

      // Windshield rod
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(24, -18);
      ctx.lineTo(36, -42);
      ctx.stroke();

      // Spoked light-blue rim wheels
      [
        { wx: -wheelBase, comp: st.rearComp },
        { wx: wheelBase, comp: st.frontComp },
      ].forEach(({ wx, comp }) => {
        ctx.save();
        ctx.translate(wx, 18 - comp);
        ctx.rotate(st.wheelRot);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, wheelRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(9, 0);
        ctx.moveTo(0, -9);
        ctx.lineTo(0, 9);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();
      ctx.restore();

      // ================================================================
      // 7. RESPONSIVE OVERLAY INTERFACE (Desktop + Mobile Portrait/Landscape)
      // ================================================================
      const isNarrow = W < 620;
      const isShort = H < 460;
      const meters = Math.max(0, Math.round((st.x - 340) / 10));
      const cycleMeters = meters % 100;
      const nextGateMeters = st.lastMilestone + 100;

      const s = isNarrow ? 0.72 : isShort ? 0.78 : 1;
      const leftX = isNarrow ? 12 : 16;
      const barX = leftX + Math.round(54 * s);
      const barW = Math.round((isNarrow ? 118 : 152) * (isNarrow ? 0.96 : s));
      const rowTop = isNarrow ? 14 : 24;
      const rowGap = Math.round(46 * s);

      // Top-left Column:
      // Biryani + green distance bar
      ctx.font = `${Math.round(36 * s)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍲', leftX + 20 * s, rowTop + 17 * s);
      drawRoundedRect(ctx, barX, rowTop, barW, 34 * s, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      drawRoundedRect(ctx, barX + 2, rowTop + 2, Math.max(4, (barW - 4) * (cycleMeters / 100)), 34 * s - 4, 3);
      ctx.fillStyle = '#53ff28';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, barX, rowTop, barW, 34 * s, 4);
      ctx.stroke();
      drawOutlinedText(ctx, `${meters}m`, barX + barW / 2, rowTop + 17 * s, Math.round(23 * s), 'center', '#ffffff', '#111827', 4.5);

      // Piggy count
      ctx.font = `${Math.round(32 * s)}px sans-serif`;
      ctx.fillText('🐖', leftX + 20 * s, rowTop + rowGap + 14 * s);
      drawOutlinedText(ctx, String(st.pigs), barX + 6, rowTop + rowGap + 15 * s, Math.round(32 * s), 'left', '#ffffff', '#111827', 5.5);

      // Flag count
      ctx.font = `${Math.round(32 * s)}px sans-serif`;
      ctx.fillText('🚩', leftX + 20 * s, rowTop + rowGap * 2 + 12 * s);
      drawOutlinedText(ctx, String(st.flags), barX + 6, rowTop + rowGap * 2 + 13 * s, Math.round(32 * s), 'left', '#ffffff', '#111827', 5.5);

      // Heart + red energy bar
      const hpY = rowTop + rowGap * 3;
      ctx.font = `${Math.round(30 * s)}px sans-serif`;
      ctx.fillText('❤️', leftX + 20 * s, hpY + 13 * s);
      drawRoundedRect(ctx, barX, hpY, barW, 26 * s, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      drawRoundedRect(ctx, barX + 2, hpY + 2, Math.max(4, (barW - 4) * (st.hp / 100)), 26 * s - 4, 3);
      ctx.fillStyle = st.hp > 30 ? '#ef4444' : '#b91c1c';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, barX, hpY, barW, 26 * s, 4);
      ctx.stroke();
      drawOutlinedText(ctx, `${Math.round(st.hp)}%`, barX + barW / 2, hpY + 13 * s, Math.round(17 * s), 'center', '#ffffff', '#111827', 4);

      // Top-center timeline bar + crown + yellow GATE badge (hides gracefully only if ultra narrow)
      const iconSize = isNarrow ? 34 : 44;
      const iconGap = isNarrow ? 6 : 8;
      const pauseW = isNarrow ? 36 : 46;
      const pauseH = isNarrow ? 36 : 48;
      const pauseRect = { x: W - pauseW - 12, y: 14, w: pauseW, h: pauseH };
      const sndRect = { x: pauseRect.x - iconSize - iconGap, y: 14, w: iconSize, h: iconSize };
      const musRect = { x: sndRect.x - iconSize - iconGap, y: 14, w: iconSize, h: iconSize };
      const homeRect = { x: musRect.x - iconSize - iconGap, y: 14, w: iconSize, h: iconSize };
      pedalRectsRef.current.icons = { pause: pauseRect, sound: sndRect, music: musRect, home: homeRect };

      const lineStart = Math.max(barX + barW + 24, W * 0.27);
      const lineEnd = Math.min(homeRect.x - 138, W * 0.72);
      if (!isNarrow && lineEnd > lineStart + 100) {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lineStart, 22);
        ctx.lineTo(lineEnd, 22);
        ctx.stroke();

        const prog = cycleMeters / 100;
        const mX = lineStart + prog * (lineEnd - lineStart);
        ctx.font = '30px sans-serif';
        ctx.fillText('👑', mX, 62);
        drawOutlinedText(ctx, `${meters}m`, mX, 58, 28, 'center', '#ffffff', '#111827', 5.5);

        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(lineEnd + 6, 46);
        ctx.lineTo(lineEnd + 24, 54);
        ctx.lineTo(lineEnd + 6, 62);
        ctx.closePath();
        ctx.fill();
        drawRoundedRect(ctx, lineEnd + 28, 40, 104, 28, 6);
        ctx.fillStyle = '#fde047';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#78350f';
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${nextGateMeters}m GATE`, lineEnd + 80, 54);
      } else if (isNarrow) {
        // Compact centered mobile milestone badge below icons
        drawRoundedRect(ctx, W - 118, 62, 106, 26, 8);
        ctx.fillStyle = '#fde047';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#78350f';
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🏁 ${nextGateMeters}m`, W - 65, 76);
      }

      // Top-right HUD icons (Home, Music, Sound, Pause)
      const iconCy = 14 + iconSize / 2;
      ctx.font = `${isNarrow ? 24 : 30}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('🏠', homeRect.x + iconSize / 2, iconCy);
      ctx.fillText(musicOn ? '🎵' : '🎶', musRect.x + iconSize / 2, iconCy);
      ctx.fillText(soundOn ? '🔊' : '🔇', sndRect.x + iconSize / 2, iconCy);

      const barP = isNarrow ? 14 : 18;
      drawRoundedRect(ctx, pauseRect.x, pauseRect.y, barP, pauseH, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawRoundedRect(ctx, pauseRect.x + pauseW - barP, pauseRect.y, barP, pauseH, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();

      // 8. Twin RPM & BOOST rings + silver 6-hole pedals overlaid on the brown dirt
      const bw = Math.min(118, Math.max(74, W * (isNarrow ? 0.19 : 0.11)));
      const bh = Math.round(bw * (isShort ? 0.96 : 1.1));
      const gw = Math.min(138, Math.max(84, W * (isNarrow ? 0.22 : 0.13)));
      const gh = Math.round(gw * (isShort ? 1.0 : 1.15));
      const padBottom = isShort ? 12 : 20;
      const sidePad = isNarrow ? 12 : Math.max(22, W * 0.04);

      const brakeRect = { x: sidePad, y: H - bh - padBottom, w: bw, h: bh };
      const gasRect = { x: W - gw - sidePad, y: H - gh - padBottom, w: gw, h: gh };
      pedalRectsRef.current.brake = brakeRect;
      pedalRectsRef.current.gas = gasRect;

      const gaugeR = isNarrow
        ? Math.min(44, Math.max(32, W * 0.1))
        : Math.min(68, Math.max(46, W * 0.068));
      const gaugeY = H - gaugeR * 0.72 - (isNarrow ? 6 : 0);
      const gSpread = isNarrow ? gaugeR * 1.18 : W * 0.082;
      drawRingGauge(ctx, W * 0.5 - gSpread, gaugeY, gaugeR, st.rpm, 'RPM');
      drawRingGauge(ctx, W * 0.5 + gSpread, gaugeY, gaugeR, st.boost / 100, 'BOOST');

      drawSixHolePedal(ctx, brakeRect.x, brakeRect.y, brakeRect.w, brakeRect.h, 'BRAKE', brakeRef.current);
      drawSixHolePedal(ctx, gasRect.x, gasRect.y, gasRect.w, gasRect.h, 'GAS', gasRef.current);

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(rafId);
    };
  }, [level, musicOn, photoImage, photoImages, soundOn, triggerBurst, triggerGameOver]);

  const syncPedalsFromPointers = () => {
    const vals = Array.from(activePointersRef.current.values());
    brakeRef.current = vals.includes('brake');
    gasRef.current = vals.includes('gas');
  };

  const handlePointerDown = (e) => {
    const x = e.clientX;
    const y = e.clientY;
    const { brake, gas, icons } = pedalRectsRef.current;

    const hit = (r) => r && x >= r.x - 10 && x <= r.x + r.w + 10 && y >= r.y - 10 && y <= r.y + r.h + 10;

    if (hit(icons.home)) {
      navigate('/');
      return;
    }
    if (hit(icons.pause)) {
      setPhase((cur) => (cur === 'playing' ? 'paused' : cur === 'paused' ? 'playing' : cur));
      return;
    }
    if (hit(icons.sound)) {
      setSoundOn((prev) => {
        const next = !prev;
        updateSettings({ soundOn: next }).catch(() => {});
        return next;
      });
      return;
    }
    if (hit(icons.music)) {
      setMusicOn((prev) => !prev);
      return;
    }

    if (hit(brake)) {
      activePointersRef.current.set(e.pointerId, 'brake');
      syncPedalsFromPointers();
      return;
    }
    if (hit(gas)) {
      activePointersRef.current.set(e.pointerId, 'gas');
      syncPedalsFromPointers();
      return;
    }

    if (y > 85) {
      activePointersRef.current.set(e.pointerId, x < window.innerWidth * 0.42 ? 'brake' : 'gas');
      syncPedalsFromPointers();
    }
  };

  const handlePointerUp = (e) => {
    if (e && e.pointerId !== undefined) {
      activePointersRef.current.delete(e.pointerId);
    } else {
      activePointersRef.current.clear();
    }
    syncPedalsFromPointers();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, width: '100vw', height: '100dvh', overflow: 'hidden', background: '#8ad7ff', touchAction: 'none', userSelect: 'none' }}>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{ display: 'block', width: '100vw', height: '100dvh', cursor: 'pointer', touchAction: 'none' }}
      />

      <FunnyBurst bursts={bursts} />
      <Confetti show={showConfetti} />

      {phase === 'paused' && (
        <div className="modal-backdrop">
          <div className="result-modal">
            <h2>Paused ⏸️</h2>
            <p className="result-score-text">Take a breather, {settings.heroName}!</p>
            <div className="result-actions">
              <button type="button" className="btn btn-mint btn-lg" onClick={() => setPhase('playing')}>
                ▶️ Resume
              </button>
              <button type="button" className="btn btn-coral btn-lg" onClick={() => triggerGameOver('stop')}>
                🛑 Stop & Save
              </button>
              <button type="button" className="btn btn-sun btn-lg" onClick={() => navigate('/')}>
                🏠 Home
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'over' && (
        <div className="modal-backdrop">
          <div className="result-modal">
            {photoImage && (
              <img src={photoImage.src} alt={settings.heroName} className="result-hero-img" />
            )}
            <h2>
              {endReason === 'flipped'
                ? 'Haha! Flipped! 😂'
                : endReason === 'fuel'
                ? 'Out of Energy! 🍲'
                : 'Awesome Ride! 🎉'}
            </h2>
            <p className="result-score-text">
              Distance: <strong>{summary.meters}m</strong> • 🐖 {summary.pigs} • 🚩 {summary.flags}
            </p>
            <div className="result-actions">
              <button type="button" className="btn btn-mint btn-lg" onClick={restartRace}>
                🔄 Play Again
              </button>
              <button type="button" className="btn btn-sun btn-lg" onClick={() => navigate('/')}>
                🏠 Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
