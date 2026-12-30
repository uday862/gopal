import React from 'react';

export function StarRating({ count = 0, max = 3, large = false, animate = false }) {
  return (
    <span aria-label={`${count} out of ${max} stars`} style={{ display: 'inline-flex', gap: large ? 8 : 3 }}>
      {Array.from({ length: max }).map((_, idx) => {
        const filled = idx < count;
        return (
          <span
            key={idx}
            className={`star-glyph ${filled ? 'filled' : ''} ${large ? 'lg' : ''} ${animate && filled ? 'pop' : ''}`}
            style={animate && filled ? { animationDelay: `${idx * 0.14}s` } : undefined}
          >
            ★
          </span>
        );
      })}
    </span>
  );
}
