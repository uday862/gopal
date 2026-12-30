import React from 'react';

const FUN_EMOJIS = ['😂', '⭐', '🎉', '❤️', '🎈', '✨', '🤩', '😄'];
const FUN_COLORS = ['#ff6b6b', '#ffd166', '#06d6a0', '#3a86ff', '#8338ec', '#ff5fa2'];

export function FunnyBurst({ bursts }) {
  if (!bursts || bursts.length === 0) return null;
  return (
    <div className="funny-burst-layer" aria-hidden="true">
      {bursts.map((b) => (
        <div
          key={b.id}
          className="funny-burst-anchor"
          style={{ left: b.x, top: b.y }}
        >
          {b.word && (
            <span
              className="comic-pop-word"
              style={{ background: b.color || FUN_COLORS[b.id % FUN_COLORS.length] }}
            >
              {b.word}
            </span>
          )}
          {Array.from({ length: b.count || 7 }).map((_, i) => {
            const angle = (Math.PI * 2 * i) / (b.count || 7) + (b.id % 3) * 0.25;
            const dist = 58 + (i % 3) * 28;
            const tx = Math.cos(angle) * dist;
            const ty = Math.sin(angle) * dist - 22;
            const emoji = (b.emojis && b.emojis[i % b.emojis.length]) || FUN_EMOJIS[(i + b.id) % FUN_EMOJIS.length];
            return (
              <span
                key={i}
                className="burst-emoji"
                style={{
                  '--tx': `${tx}px`,
                  '--ty': `${ty}px`,
                  animationDelay: `${i * 0.025}s`,
                }}
              >
                {emoji}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
