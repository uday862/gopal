import React, { useMemo } from 'react';

const COLORS = ['#ff6b6b', '#ffd166', '#06d6a0', '#3a86ff', '#8338ec', '#ff5fa2', '#ff9f1c'];

export function Confetti({ show }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }).map((_, i) => ({
        id: i,
        left: `${(i * 2.9 + ((i * 17) % 7)) % 100}%`,
        color: COLORS[i % COLORS.length],
        delay: `${(i % 10) * 0.08}s`,
        duration: `${2.2 + (i % 5) * 0.35}s`,
        rotate: `${(i * 37) % 360}deg`,
      })),
    []
  );

  if (!show) return null;
  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={{
            left: p.left,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
            transform: `rotate(${p.rotate})`,
          }}
        />
      ))}
    </div>
  );
}
