import { useEffect, useRef, useState } from 'react';
import { FadeIn, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';

/**
 * Motion kept small on purpose: numbers that ease to a new value and list rows
 * that fade in and out instead of jumping. The confirm tap is in services/haptics.
 * Everything here stops when the system "reduce motion" setting is on.
 */

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Eases from the previous value to the new one. The first render shows the value as is. */
export function useTweenedNumber(value: number, duration = 450): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const shownRef = useRef(value);
  useEffect(() => {
    const start = shownRef.current;
    if (reduced || !Number.isFinite(value) || !Number.isFinite(start) || start === value) {
      shownRef.current = value;
      setShown(value);
      return undefined;
    }
    from.current = start;
    const began = Date.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - began) / duration);
      const next = from.current + (value - from.current) * easeOut(t);
      shownRef.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);
  return shown;
}

/** Props for an `Animated.View` row in a short list that gains or loses items. */
export const rowMotion = {
  entering: FadeIn.duration(180),
  exiting: FadeOut.duration(140),
  layout: LinearTransition.duration(200),
} as const;

/** For content that opens under a "show more" control. */
export const revealMotion = { entering: FadeIn.duration(160) } as const;
