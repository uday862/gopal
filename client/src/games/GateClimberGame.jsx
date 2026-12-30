import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { GameShell } from '../components/GameShell';
import { FunnyBurst } from '../components/FunnyBurst';
import { useFunnyBurst } from '../utils/useFunnyBurst';
import { useAuth } from '../context/AuthContext';
import { playClimbSound, playSound, speakText } from '../utils/audio';

// 10 progressive levels with taller gates & unique sky/lighting themes
const GATE_LEVELS = [
  { id: 1, name: 'Sunny Park', bars: 10, skyTop: '#38bdf8', skyBot: '#fef9c3', ground: '#4ade80', fog: '#bae6fd', metal: '#334155', birds: 1, wind: 0, slippery: 0.1 },
  { id: 2, name: 'Morning Garden', bars: 12, skyTop: '#0ea5e9', skyBot: '#fde68a', ground: '#22c55e', fog: '#e0f2fe', metal: '#475569', birds: 1, wind: 0.15, slippery: 0.16 },
  { id: 3, name: 'Golden Sunset', bars: 14, skyTop: '#f97316', skyBot: '#fde047', ground: '#84cc16', fog: '#fed7aa', metal: '#3f3f46', birds: 2, wind: 0.25, slippery: 0.2 },
  { id: 4, name: 'City Dusk', bars: 16, skyTop: '#6366f1', skyBot: '#fbcfe8', ground: '#64748b', fog: '#c7d2fe', metal: '#1e293b', birds: 2, wind: 0.35, slippery: 0.22 },
  { id: 5, name: 'Snowy Morning', bars: 18, skyTop: '#7dd3fc', skyBot: '#f8fafc', ground: '#e2e8f0', fog: '#e0f2fe', metal: '#475569', birds: 2, wind: 0.48, slippery: 0.32 },
  { id: 6, name: 'Emerald Jungle', bars: 20, skyTop: '#10b981', skyBot: '#d9f99d', ground: '#15803d', fog: '#bbf7d0', metal: '#292524', birds: 3, wind: 0.42, slippery: 0.28 },
  { id: 7, name: 'Beach Breeze', bars: 22, skyTop: '#0284c7', skyBot: '#bae6fd', ground: '#fcd34d', fog: '#bae6fd', metal: '#334155', birds: 3, wind: 0.62, slippery: 0.3 },
  { id: 8, name: 'Purple Twilight', bars: 24, skyTop: '#7e22ce', skyBot: '#f472b6', ground: '#334155', fog: '#e9d5ff', metal: '#1f2937', birds: 3, wind: 0.68, slippery: 0.34 },
  { id: 9, name: 'Temple Courtyard', bars: 26, skyTop: '#d97706', skyBot: '#fef08a', ground: '#a16207', fog: '#fde68a', metal: '#44403c', birds: 4, wind: 0.72, slippery: 0.36 },
  { id: 10, name: 'Starlight Sky', bars: 28, skyTop: '#0f172a', skyBot: '#3b82f6', ground: '#1e293b', fog: '#1e3a8a', metal: '#64748b', birds: 4, wind: 0.85, slippery: 0.38 },
];

const BAR_SPACING = 1.15;
const GATE_WIDTH = 4.6;
const LANES = [-1.25, 0, 1.25];

function makeMetalTextures() {
  const size = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dctx = diffCanvas.getContext('2d');
  dctx.fillStyle = '#94a3b8';
  dctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const shade = 120 + Math.floor(Math.random() * 55);
    dctx.fillStyle = `rgba(${shade},${shade + 6},${shade + 12},0.26)`;
    dctx.fillRect(0, Math.random() * size, size, 1 + Math.random() * 2);
  }
  // Subtle rivets
  dctx.fillStyle = 'rgba(30,41,59,0.35)';
  for (let x = 24; x < size; x += 64) {
    dctx.beginPath();
    dctx.arc(x, 32, 4, 0, Math.PI * 2);
    dctx.arc(x, 224, 4, 0, Math.PI * 2);
    dctx.fill();
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);

  const rough = new THREE.CanvasTexture(diffCanvas);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(2, 1);

  return { map, bumpMap: rough };
}

function buildGateData(lvlCfg) {
  const bars = [];
  const checkpoints = new Set([0]);
  for (let i = 0; i < lvlCfg.bars; i++) {
    const y = 1.3 + i * BAR_SPACING;
    const isCheckpoint = i > 0 && i % 4 === 0 && i < lvlCfg.bars - 1;
    if (isCheckpoint) checkpoints.add(i);
    const isSlippery =
      i >= 2 &&
      i < lvlCfg.bars - 1 &&
      !isCheckpoint &&
      ((i * 37 + lvlCfg.id * 19) % 100) / 100 < lvlCfg.slippery;
    const starLane =
      i >= 1 && (i % 2 === 1 || i === lvlCfg.bars - 2)
        ? LANES[(i * 7 + lvlCfg.id) % 3]
        : null;
    bars.push({
      index: i,
      y,
      isCheckpoint,
      isSlippery,
      starLane,
      slipperyLane: isSlippery ? LANES[(i + lvlCfg.id) % 3] : null,
    });
  }

  const birds = Array.from({ length: lvlCfg.birds }).map((_, idx) => ({
    id: idx,
    barIdx: Math.min(lvlCfg.bars - 2, 2 + Math.floor(((idx + 0.5) / lvlCfg.birds) * (lvlCfg.bars - 3))),
    speed: 1.55 + (idx % 3) * 0.55 + lvlCfg.id * 0.08,
    dir: idx % 2 === 0 ? 1 : -1,
    phase: idx * 2.1,
  }));

  return { bars, checkpoints, birds, topY: 1.3 + lvlCfg.bars * BAR_SPACING };
}

// Smooth Error Boundary if WebGL isn't available
class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: 32,
            textAlign: 'center',
            background: '#fef3c7',
            borderRadius: 20,
            fontWeight: 800,
          }}
        >
          <p style={{ fontSize: '1.25rem', margin: '0 0 8px' }}>3D view needs WebGL on this device.</p>
          <p style={{ margin: 0, color: '#64748b' }}>Try opening in Chrome, Edge, or Safari with hardware acceleration enabled.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

// Smoothly articulated 3D climber with Gopal's real photo face!
function ClimberModel({
  barY,
  laneX,
  leftHandUp,
  rightHandUp,
  slipping,
  windPush,
  photoTexture,
}) {
  const groupRef = useRef();
  const lArmRef = useRef();
  const rArmRef = useRef();
  const lLegRef = useRef();
  const rLegRef = useRef();

  const curPos = useRef(new THREE.Vector3(0, 1.3, 0.36));

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const targetY = barY;
    const targetX = laneX + windPush * 0.38;

    curPos.current.x = THREE.MathUtils.lerp(curPos.current.x, targetX, dt * 9);
    curPos.current.y = THREE.MathUtils.lerp(curPos.current.y, targetY, dt * (slipping ? 5.5 : 10));

    if (groupRef.current) {
      groupRef.current.position.set(curPos.current.x, curPos.current.y, 0.38);
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        slipping ? Math.sin(t * 18) * 0.45 : -windPush * 0.16,
        dt * 10
      );
    }

    // Natural hand & foot climbing poses
    if (lArmRef.current) {
      const targetRot = leftHandUp ? -0.35 + Math.sin(t * 4) * 0.04 : -1.05;
      lArmRef.current.rotation.x = THREE.MathUtils.lerp(lArmRef.current.rotation.x, targetRot, dt * 12);
    }
    if (rArmRef.current) {
      const targetRot = rightHandUp ? -0.35 + Math.cos(t * 4) * 0.04 : -1.05;
      rArmRef.current.rotation.x = THREE.MathUtils.lerp(rArmRef.current.rotation.x, targetRot, dt * 12);
    }
    if (lLegRef.current) {
      const targetLeg = rightHandUp ? -0.52 : -0.18;
      lLegRef.current.rotation.x = THREE.MathUtils.lerp(lLegRef.current.rotation.x, targetLeg, dt * 11);
    }
    if (rLegRef.current) {
      const targetLeg = leftHandUp ? -0.52 : -0.18;
      rLegRef.current.rotation.x = THREE.MathUtils.lerp(rLegRef.current.rotation.x, targetLeg, dt * 11);
    }
  });

  return (
    <group ref={groupRef} position={[0, 1.3, 0.38]}>
      {/* Torso */}
      <mesh position={[0, -0.35, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.26, 0.36, 8, 16]} />
        <meshStandardMaterial color="#3a86ff" roughness={0.48} metalness={0.08} />
      </mesh>
      {/* Safety belt strap */}
      <mesh position={[0, -0.5, 0]} castShadow>
        <cylinderGeometry args={[0.275, 0.275, 0.1, 16]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.5} />
      </mesh>

      {/* Head with golden collar & Gopal's photo face! */}
      <group position={[0, 0.24, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.3, 24, 24]} />
          <meshStandardMaterial color="#fde68a" roughness={0.5} />
        </mesh>
        {/* Front photo face disc facing camera */}
        <mesh position={[0, 0, 0.285]}>
          <circleGeometry args={[0.285, 32]} />
          <meshBasicMaterial map={photoTexture || undefined} color={photoTexture ? '#ffffff' : '#fde047'} />
        </mesh>
        {/* Helmet rim ring */}
        <mesh position={[0, 0, 0.27]}>
          <torusGeometry args={[0.29, 0.035, 10, 32]} />
          <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.25} />
        </mesh>
      </group>

      {/* Left Arm reaching to bar */}
      <group ref={lArmRef} position={[-0.31, -0.15, 0]}>
        <mesh position={[0, 0.32, -0.16]} castShadow>
          <capsuleGeometry args={[0.09, 0.42, 6, 12]} />
          <meshStandardMaterial color="#60a5fa" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.56, -0.26]} castShadow>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#ffedd5" roughness={0.6} />
        </mesh>
      </group>

      {/* Right Arm reaching to bar */}
      <group ref={rArmRef} position={[0.31, -0.15, 0]}>
        <mesh position={[0, 0.32, -0.16]} castShadow>
          <capsuleGeometry args={[0.09, 0.42, 6, 12]} />
          <meshStandardMaterial color="#60a5fa" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.56, -0.26]} castShadow>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#ffedd5" roughness={0.6} />
        </mesh>
      </group>

      {/* Left Leg & shoe */}
      <group ref={lLegRef} position={[-0.14, -0.68, 0]}>
        <mesh position={[0, -0.26, -0.05]} castShadow>
          <capsuleGeometry args={[0.1, 0.38, 6, 12]} />
          <meshStandardMaterial color="#1e3a8a" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.52, -0.12]} castShadow>
          <boxGeometry args={[0.2, 0.14, 0.28]} />
          <meshStandardMaterial color="#ef4444" roughness={0.45} />
        </mesh>
      </group>

      {/* Right Leg & shoe */}
      <group ref={rLegRef} position={[0.14, -0.68, 0]}>
        <mesh position={[0, -0.26, -0.05]} castShadow>
          <capsuleGeometry args={[0.1, 0.38, 6, 12]} />
          <meshStandardMaterial color="#1e3a8a" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.52, -0.12]} castShadow>
          <boxGeometry args={[0.2, 0.14, 0.28]} />
          <meshStandardMaterial color="#ef4444" roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

function FlyingBird({ bird, bars, climberBar, climberLane, onHitBird }) {
  const ref = useRef();
  const lWing = useRef();
  const rWing = useRef();
  const cdRef = useRef(0);
  const y = bars[bird.barIdx]?.y ?? 3.5;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime + bird.phase;
    const x = Math.sin(t * bird.speed * 0.48) * 3.4 * bird.dir;
    const fy = y + 0.52 + Math.sin(t * 4) * 0.18;
    if (ref.current) {
      ref.current.position.set(x, fy, 0.65);
      ref.current.rotation.y = Math.cos(t * bird.speed * 0.48) * bird.dir > 0 ? 0 : Math.PI;
    }
    const flap = Math.sin(t * 16) * 0.65;
    if (lWing.current) lWing.current.rotation.x = flap;
    if (rWing.current) rWing.current.rotation.x = -flap;

    if (cdRef.current > 0) cdRef.current -= delta;
    if (cdRef.current <= 0 && climberBar === bird.barIdx && Math.abs(x - climberLane) < 0.72) {
      cdRef.current = 1.6;
      onHitBird(bird.id);
    }
  });

  return (
    <group ref={ref} position={[0, y, 0.65]}>
      <mesh castShadow>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshStandardMaterial color="#fb7185" roughness={0.45} />
      </mesh>
      <mesh position={[0.22, 0.04, 0]}>
        <coneGeometry args={[0.09, 0.22, 8]} />
        <meshStandardMaterial color="#facc15" />
      </mesh>
      <mesh ref={lWing} position={[0, 0.06, 0.22]}>
        <boxGeometry args={[0.24, 0.04, 0.34]} />
        <meshStandardMaterial color="#f43f5e" />
      </mesh>
      <mesh ref={rWing} position={[0, 0.06, -0.22]}>
        <boxGeometry args={[0.24, 0.04, 0.34]} />
        <meshStandardMaterial color="#f43f5e" />
      </mesh>
    </group>
  );
}

function SpinningStar({ x, y, collected }) {
  const ref = useRef();
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 2.4;
      ref.current.position.y = y + 0.56 + Math.sin(state.clock.elapsedTime * 3.2 + x) * 0.1;
    }
  });
  if (collected) return null;
  return (
    <mesh ref={ref} position={[x, y + 0.56, 0.22]} castShadow>
      <octahedronGeometry args={[0.26, 0]} />
      <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.5} metalness={0.75} roughness={0.2} />
    </mesh>
  );
}

function GoldenBell({ y, ringing }) {
  const ref = useRef();
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.z = ringing
        ? Math.sin(state.clock.elapsedTime * 22) * 0.45
        : Math.sin(state.clock.elapsedTime * 1.6) * 0.08;
    }
  });
  return (
    <group ref={ref} position={[0, y + 0.45, 0.15]}>
      <mesh castShadow>
        <coneGeometry args={[0.56, 0.72, 24]} />
        <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={ringing ? 0.85 : 0.28} metalness={0.9} roughness={0.18} />
      </mesh>
      <mesh position={[0, -0.34, 0]}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color="#92400e" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

function FollowCamera({ targetY }) {
  const { camera } = useThree();
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const goalY = Math.max(2.8, targetY + 0.9);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, goalY, dt * 4.5);
    camera.lookAt(0, goalY - 0.35, 0);
  });
  return null;
}

function WindStreaks({ strength, yCenter }) {
  const refs = useRef([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const x = ((t * (2.5 + strength * 3.5) + i * 2.3) % 11) - 5.5;
      m.position.set(x, yCenter - 2 + (i % 5) * 1.25, 0.9);
    });
  });
  if (strength <= 0.05) return null;
  return (
    <group>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)}>
          <boxGeometry args={[1.6, 0.045, 0.04]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.42} />
        </mesh>
      ))}
    </group>
  );
}

function GateScene({
  lvlCfg,
  gateData,
  climberBar,
  laneIdx,
  lastHand,
  slipping,
  windPush,
  collectedStars,
  ringing,
  photoTexture,
  onHitBird,
}) {
  const metalTex = useMemo(() => makeMetalTextures(), []);
  const currentY = gateData.bars[climberBar]?.y ?? 1.3;

  return (
    <>
      <color attach="background" args={[lvlCfg.skyTop]} />
      <fog attach="fog" args={[lvlCfg.fog, 12, 34]} />

      <ambientLight intensity={0.62} />
      <hemisphereLight args={[lvlCfg.skyBot, lvlCfg.ground, 0.7]} />
      <directionalLight
        position={[6, currentY + 10, 8]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      <FollowCamera targetY={currentY} />

      <Physics gravity={[0, -9.81, 0]}>
        {/* Ground / soft safety mat */}
        <RigidBody type="fixed">
          <mesh position={[0, -0.25, 0]} receiveShadow>
            <boxGeometry args={[28, 0.5, 16]} />
            <meshStandardMaterial color={lvlCfg.ground} roughness={0.9} />
          </mesh>
          {/* Soft green bounce mat right under the gate */}
          <mesh position={[0, 0.12, 0.4]} receiveShadow>
            <boxGeometry args={[GATE_WIDTH + 1.2, 0.24, 2.2]} />
            <meshStandardMaterial color="#34d399" roughness={0.75} />
          </mesh>
        </RigidBody>

        {/* Heavy vertical steel side pillars */}
        {[-GATE_WIDTH / 2, GATE_WIDTH / 2].map((px, i) => (
          <RigidBody key={i} type="fixed">
            <mesh position={[px, gateData.topY / 2 + 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.38, gateData.topY + 1.2, 0.38]} />
              <meshStandardMaterial
                color={lvlCfg.metal}
                map={metalTex.map}
                bumpMap={metalTex.bumpMap}
                bumpScale={0.04}
                metalness={0.82}
                roughness={0.32}
              />
            </mesh>
            {/* Ornamental pillar cap sphere */}
            <mesh position={[px, gateData.topY + 1.05, 0]} castShadow>
              <sphereGeometry args={[0.28, 16, 16]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
            </mesh>
          </RigidBody>
        ))}

        {/* Vertical ornamental iron bars */}
        {[-1.5, -0.75, 0, 0.75, 1.5].map((vx, i) => (
          <mesh key={i} position={[vx, gateData.topY / 2 + 0.2, -0.06]} castShadow>
            <cylinderGeometry args={[0.048, 0.048, gateData.topY + 0.6, 10]} />
            <meshStandardMaterial color={lvlCfg.metal} metalness={0.78} roughness={0.35} />
          </mesh>
        ))}

        {/* Horizontal climbing bars (with Rapier colliders!) */}
        {gateData.bars.map((bar) => (
          <group key={bar.index}>
            <RigidBody type="fixed">
              <mesh position={[0, bar.y, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.088, 0.088, GATE_WIDTH, 16]} />
                <meshStandardMaterial
                  color={bar.isCheckpoint ? '#10b981' : bar.isSlippery ? '#67e8f9' : '#64748b'}
                  map={metalTex.map}
                  metalness={bar.isSlippery ? 0.92 : 0.78}
                  roughness={bar.isSlippery ? 0.08 : 0.34}
                  emissive={bar.isCheckpoint ? '#059669' : bar.isSlippery ? '#06b6d4' : '#000000'}
                  emissiveIntensity={bar.isCheckpoint ? 0.35 : bar.isSlippery ? 0.22 : 0}
                />
              </mesh>
            </RigidBody>

            {/* Checkpoint flag */}
            {bar.isCheckpoint && (
              <mesh position={[GATE_WIDTH / 2 + 0.55, bar.y + 0.15, 0]}>
                <boxGeometry args={[0.85, 0.36, 0.06]} />
                <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.4} />
              </mesh>
            )}

            {/* Collectible star */}
            {bar.starLane !== null && (
              <SpinningStar
                x={bar.starLane}
                y={bar.y}
                collected={collectedStars.has(bar.index)}
              />
            )}
          </group>
        ))}

        {/* Top crossbar supporting the Golden Bell */}
        <RigidBody type="fixed">
          <mesh position={[0, gateData.topY, 0]} castShadow>
            <boxGeometry args={[GATE_WIDTH + 0.5, 0.24, 0.32]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.22} />
          </mesh>
        </RigidBody>
      </Physics>

      {/* Golden Bell at top */}
      <GoldenBell y={gateData.topY} ringing={ringing} />

      {/* Flying bird obstacles */}
      {gateData.birds.map((b) => (
        <FlyingBird
          key={b.id}
          bird={b}
          bars={gateData.bars}
          climberBar={climberBar}
          climberLane={LANES[laneIdx]}
          onHitBird={onHitBird}
        />
      ))}

      {/* Wind gust ribbons */}
      <WindStreaks strength={lvlCfg.wind} yCenter={currentY} />

      {/* Articulated 3D Climber with Gopal's real photo */}
      <ClimberModel
        barY={currentY}
        laneX={LANES[laneIdx]}
        leftHandUp={lastHand === 'left'}
        rightHandUp={lastHand === 'right'}
        slipping={slipping}
        windPush={windPush}
        photoTexture={photoTexture}
      />
    </>
  );
}

export function GateClimberGame() {
  const { settings, getGamePhotoUrl } = useAuth();
  const photoUrl = getGamePhotoUrl('gate-climber');
  const { bursts, triggerBurst } = useFunnyBurst();

  const [difficulty, setDifficulty] = useState(settings.difficulty || 'easy');
  const [stageIdx, setStageIdx] = useState(0); // 0..9 (10 levels!)
  const [started, setStarted] = useState(false);
  const [climberBar, setClimberBar] = useState(0);
  const [laneIdx, setLaneIdx] = useState(1);
  const [lastHand, setLastHand] = useState('right');
  const [checkpoint, setCheckpoint] = useState(0);
  const [collectedStars, setCollectedStars] = useState(() => new Set());
  const [slipping, setSlipping] = useState(false);
  const [slips, setSlips] = useState(0);
  const [ringing, setRinging] = useState(false);
  const [windPush, setWindPush] = useState(0);
  const [result, setResult] = useState(null);
  const [photoTexture, setPhotoTexture] = useState(null);

  const lvlCfg = GATE_LEVELS[stageIdx];
  const gateData = useMemo(() => buildGateData(lvlCfg), [lvlCfg]);

  // Load Gopal's real photo into a Three.js texture
  useEffect(() => {
    if (!photoUrl) return;
    const loader = new THREE.TextureLoader();
    loader.load(photoUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      setPhotoTexture(tex);
    });
  }, [photoUrl]);

  // Gentle wind cycle
  useEffect(() => {
    if (!started || lvlCfg.wind <= 0) {
      setWindPush(0);
      return;
    }
    const id = window.setInterval(() => {
      const gust = Math.sin(Date.now() / 1600) * lvlCfg.wind;
      setWindPush(gust);
      if (Math.abs(gust) > 0.65 && Math.random() < 0.25) {
        playClimbSound('wind', settings.soundOn);
      }
    }, 180);
    return () => window.clearInterval(id);
  }, [lvlCfg.wind, settings.soundOn, started]);

  const resetStage = useCallback(
    (nextStage = stageIdx, autoStart = false) => {
      setStageIdx(nextStage);
      setClimberBar(0);
      setLaneIdx(1);
      setLastHand('right');
      setCheckpoint(0);
      setCollectedStars(new Set());
      setSlipping(false);
      setSlips(0);
      setRinging(false);
      setResult(null);
      setStarted(autoStart);
    },
    [stageIdx]
  );

  const handleDifficultyChange = (diff) => {
    setDifficulty(diff);
    const jumpStage = diff === 'easy' ? 0 : diff === 'medium' ? 3 : 6;
    resetStage(jumpStage, false);
  };

  const triggerGentleSlip = useCallback(
    (reason) => {
      if (slipping || ringing || result) return;
      setSlipping(true);
      setSlips((s) => s + 1);
      playClimbSound('slip', settings.soundOn);
      triggerBurst(window.innerWidth / 2, window.innerHeight * 0.44, {
        word: reason === 'bird' ? 'TWEET! BOING! 🐦' : 'WHOA! SLIPPERY! 😂',
        color: '#06b6d4',
        emojis: ['😂', '💨', reason === 'bird' ? '🐦' : '🧊'],
        count: 7,
      });
      window.setTimeout(() => {
        setClimberBar(checkpoint);
        setSlipping(false);
      }, 620);
    },
    [checkpoint, result, ringing, settings.soundOn, slipping, triggerBurst]
  );

  const handleHitBird = useCallback(() => {
    playClimbSound('bird', settings.soundOn);
    triggerGentleSlip('bird');
  }, [settings.soundOn, triggerGentleSlip]);

  const collectIfStar = useCallback(
    (barIdx, lane) => {
      const bar = gateData.bars[barIdx];
      if (!bar || bar.starLane === null) return;
      if (Math.abs(bar.starLane - LANES[lane]) < 0.1) {
        setCollectedStars((prev) => {
          if (prev.has(barIdx)) return prev;
          const next = new Set(prev);
          next.add(barIdx);
          playSound('giggle', settings.soundOn);
          triggerBurst(window.innerWidth / 2, window.innerHeight * 0.36, {
            word: 'STAR! YAY! ⭐',
            color: '#f59e0b',
            emojis: ['⭐', '😂', '✨'],
            count: 7,
          });
          return next;
        });
      }
    },
    [gateData.bars, settings.soundOn, triggerBurst]
  );

  const climbStep = useCallback(
    (hand, shift = 0) => {
      if (!started || slipping || ringing || result) return;

      const nextLane = Math.max(0, Math.min(2, laneIdx + shift));
      setLaneIdx(nextLane);
      setLastHand(hand);

      // Move up if climbing hand differs or straight up
      const nextBar = Math.min(lvlCfg.bars, climberBar + (shift !== 0 && climberBar > 0 ? 0 : 1));
      if (nextBar === climberBar) {
        playClimbSound('clang', settings.soundOn);
        collectIfStar(climberBar, nextLane);
        return;
      }

      playClimbSound('clang', settings.soundOn);
      setClimberBar(nextBar);

      if (nextBar >= lvlCfg.bars) {
        setRinging(true);
        playClimbSound('bell', settings.soundOn);
        speakText(`Ding ding! ${settings.heroName} rang the golden bell!`, settings.soundOn);
        triggerBurst(window.innerWidth / 2, window.innerHeight * 0.32, {
          word: 'DING DING! 🎉',
          color: '#f59e0b',
          emojis: ['🔔', '⭐', '😂', '🎉', '👑'],
          count: 11,
        });
        window.setTimeout(() => {
          const stars = slips === 0 ? 3 : slips <= 2 ? 2 : 1;
          setResult({
            stars,
            points: (stageIdx + 1) * 50 + collectedStars.size * 15 - slips * 5,
            message: `Level ${lvlCfg.id} (${lvlCfg.name}) cleared! Collected ${collectedStars.size} stars!`,
          });
        }, 950);
        return;
      }

      const barObj = gateData.bars[nextBar];
      if (barObj?.isCheckpoint && nextBar > checkpoint) {
        setCheckpoint(nextBar);
        playClimbSound('checkpoint', settings.soundOn);
        triggerBurst(window.innerWidth / 2, window.innerHeight * 0.38, {
          word: 'CHECKPOINT! 🚩',
          color: '#10b981',
          emojis: ['🚩', '⭐', '✨'],
          count: 7,
        });
      }

      collectIfStar(nextBar, nextLane);

      // Check slippery bar obstacle!
      if (barObj?.isSlippery && Math.abs((barObj.slipperyLane ?? 99) - LANES[nextLane]) < 0.1) {
        window.setTimeout(() => triggerGentleSlip('ice'), 120);
      }
    },
    [
      checkpoint,
      climberBar,
      collectIfStar,
      collectedStars.size,
      gateData.bars,
      laneIdx,
      lvlCfg.bars,
      lvlCfg.id,
      lvlCfg.name,
      result,
      ringing,
      settings.heroName,
      settings.soundOn,
      slipping,
      slips,
      stageIdx,
      started,
      triggerBurst,
      triggerGentleSlip,
    ]
  );

  // Keyboard controls
  useEffect(() => {
    const onKey = (e) => {
      if (!started && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setStarted(true);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        climbStep('left', -1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        climbStep('right', 1);
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w' || e.key === ' ') {
        e.preventDefault();
        climbStep(lastHand === 'left' ? 'right' : 'left', 0);
      } else if (e.key.toLowerCase() === 'q') {
        climbStep('left', 0);
      } else if (e.key.toLowerCase() === 'e') {
        climbStep('right', 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [climbStep, lastHand, started]);

  const progressPct = Math.min(100, Math.round((climberBar / lvlCfg.bars) * 100));

  return (
    <GameShell
      gameId="gate-climber"
      level={difficulty}
      onLevelChange={handleDifficultyChange}
      onPlayAgain={() => resetStage(stageIdx, true)}
      result={result}
      extraInstruction={`Tap Left Hand, Right Hand, or arrows to climb up to the golden bell!`}
    >
      <FunnyBurst bursts={bursts} />

      {/* 10 Level selector pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
        {GATE_LEVELS.map((l, idx) => (
          <button
            key={l.id}
            type="button"
            className={`level-tab ${stageIdx === idx ? 'active' : ''}`}
            style={{
              background: stageIdx === idx ? '#f59e0b' : '#e2e8f0',
              color: stageIdx === idx ? '#ffffff' : '#334155',
              padding: '6px 11px',
              fontSize: '0.85rem',
            }}
            onClick={() => resetStage(idx, false)}
          >
            L{l.id}
          </button>
        ))}
      </div>

      <div className="hud-row">
        <span className="hud-pill accent">🏔️ Level {lvlCfg.id}: {lvlCfg.name}</span>
        <span className="hud-pill">⬆️ Climb: {progressPct}%</span>
        <span className="hud-pill">⭐ Stars: {collectedStars.size}</span>
        <span className="hud-pill">🚩 Saved: Bar {checkpoint}</span>
        {Math.abs(windPush) > 0.2 && (
          <span className="hud-pill">💨 Wind {windPush > 0 ? '➡️' : '⬅️'}</span>
        )}
      </div>

      {/* 3D Canvas Viewport */}
      <div
        className="game-canvas-wrap gate-3d-wrap"
        style={{ background: lvlCfg.skyTop, position: 'relative' }}
      >
        <CanvasErrorBoundary>
          <Canvas shadows camera={{ position: [0, 2.8, 7.6], fov: 46 }}>
            <Suspense fallback={null}>
              <GateScene
                lvlCfg={lvlCfg}
                gateData={gateData}
                climberBar={climberBar}
                laneIdx={laneIdx}
                lastHand={lastHand}
                slipping={slipping}
                windPush={windPush}
                collectedStars={collectedStars}
                ringing={ringing}
                photoTexture={photoTexture}
                onHitBird={handleHitBird}
              />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>

        {/* Start overlay with required safety reminder! */}
        {!started && !result && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.56)',
              backdropFilter: 'blur(3px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              textAlign: 'center',
              color: '#ffffff',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: '2rem', fontWeight: 900 }}>
              🧗 {settings.heroName}&apos;s 3D Gate Climb
            </h2>
            <p style={{ margin: '0 0 12px', fontWeight: 700, maxWidth: 420 }}>
              Level {lvlCfg.id}: <strong>{lvlCfg.name}</strong> ({lvlCfg.bars} bars to the golden bell 🔔)
            </p>
            <div
              style={{
                background: '#fef3c7',
                color: '#92400e',
                border: '3px solid #f59e0b',
                borderRadius: 16,
                padding: '9px 16px',
                fontWeight: 900,
                marginBottom: 16,
                fontSize: '0.95rem',
              }}
            >
              ⚠️ Pretend game only — Do NOT try climbing real gates at home!
            </div>
            <button
              type="button"
              className="btn btn-mint btn-lg"
              onClick={() => {
                setStarted(true);
                speakText(`Let's climb, ${settings.heroName}! Ring the bell at the top!`, settings.soundOn);
              }}
            >
              ▶️ Start Climbing!
            </button>
          </div>
        )}
      </div>

      {/* Big Kid-Friendly Touch & Hand Controls */}
      <div className="gate-touch-grid">
        <button
          type="button"
          className="touch-btn"
          style={{ background: 'linear-gradient(180deg, #60a5fa, #2563eb)' }}
          onPointerDown={() => climbStep('left', -1)}
        >
          ◀ Left
        </button>
        <button
          type="button"
          className="touch-btn"
          style={{ background: 'linear-gradient(180deg, #fbbf24, #d97706)', boxShadow: '0 6px 0 #92400e' }}
          onPointerDown={() => climbStep('left', 0)}
        >
          🤚 Left
        </button>
        <button
          type="button"
          className="touch-btn go-pedal gate-climb-main"
          style={{ minWidth: 0, minHeight: 58, fontSize: '1.2rem' }}
          onPointerDown={() => climbStep(lastHand === 'left' ? 'right' : 'left', 0)}
        >
          ⬆️ Climb!
        </button>
        <button
          type="button"
          className="touch-btn"
          style={{ background: 'linear-gradient(180deg, #fbbf24, #d97706)', boxShadow: '0 6px 0 #92400e' }}
          onPointerDown={() => climbStep('right', 0)}
        >
          Right ✋
        </button>
        <button
          type="button"
          className="touch-btn"
          style={{ background: 'linear-gradient(180deg, #60a5fa, #2563eb)' }}
          onPointerDown={() => climbStep('right', 1)}
        >
          Right ▶
        </button>
      </div>

      <p style={{ margin: 0, fontWeight: 700, color: '#475569', textAlign: 'center' }}>
        Green bars = Checkpoints • Cyan shiny bars = Slippery! • Avoid flapping birds 🐦
      </p>
    </GameShell>
  );
}
