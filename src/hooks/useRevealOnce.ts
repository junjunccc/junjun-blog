import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "./useReducedMotion";

/**
 * Lightweight IntersectionObserver hook for one-shot 15fps darkroom reveals.
 * Uses a callback ref so elements mounted asynchronously (e.g. after data loading)
 * are always observed immediately.
 */
export function useRevealOnce(enabled: boolean): {
  ref: (node: HTMLElement | null) => void;
  revealed: boolean;
} {
  const reducedMotion = useReducedMotion();
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState<boolean>(
    () => !enabled || reducedMotion
  );

  const ref = useCallback((el: HTMLElement | null) => {
    setNode(el);
  }, []);

  useEffect(() => {
    if (!enabled || reducedMotion) {
      setRevealed(true);
      return;
    }
    if (!node || revealed) return;

    if (typeof IntersectionObserver === "undefined") {
      setRevealed(true);
      return;
    }

    // Immediately reveal if already inside or above the viewport on mount
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.98) {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -12px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [node, enabled, reducedMotion, revealed]);

  return { ref, revealed };
}
