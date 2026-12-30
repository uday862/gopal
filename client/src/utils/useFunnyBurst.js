import { useCallback, useRef, useState } from 'react';

export function useFunnyBurst() {
  const [bursts, setBursts] = useState([]);
  const idRef = useRef(1);

  const triggerBurst = useCallback((x, y, options = {}) => {
    const id = idRef.current++;
    const next = {
      id,
      x,
      y,
      word: options.word || '',
      color: options.color,
      emojis: options.emojis,
      count: options.count || 7,
    };
    setBursts((prev) => [...prev, next]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1050);
  }, []);

  return { bursts, triggerBurst };
}
