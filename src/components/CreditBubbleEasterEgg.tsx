import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface FloatingBubble {
  id: number;
  leftPct: number;
  sizePx: number;
  durationMs: number;
  swayA: string;
  swayB: string;
  swayC: string;
  gradient: string;
}

interface BurstEffect {
  id: number;
  x: number;
  y: number;
  particles: Array<{ id: number; tx: string; ty: string; size: number; color: string }>;
}

const BUBBLE_GRADIENTS = [
  'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.72) 0%, rgba(196,181,253,0.42) 38%, rgba(124,58,237,0.22) 78%, rgba(255,255,255,0.45) 100%)',
  'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.78) 0%, rgba(103,232,249,0.38) 40%, rgba(56,189,248,0.18) 78%, rgba(255,255,255,0.42) 100%)',
  'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.8) 0%, rgba(240,171,252,0.42) 40%, rgba(192,38,211,0.2) 78%, rgba(255,255,255,0.48) 100%)',
  'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.82) 0%, rgba(224,231,255,0.38) 45%, rgba(167,139,250,0.2) 82%, rgba(255,255,255,0.5) 100%)',
];

const PARTICLE_COLORS = ['#ffffff', '#c4b5fd', '#67e8f9', '#f0abfc', '#a78bfa'];

const SHOW_DURATION_MS = 10_000;

/**
 * Glossy top-right credit bubble pill ("made by SOUMYADIPTO MUKHERJEE")
 * with a tactile pop/burst animation and an exact 10-second full-screen
 * floating bubble stream (pointer-events-none so UI controls stay usable).
 */
export function CreditBubbleEasterEgg() {
  const [isPopped, setIsPopped] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [reducedMotionGlow, setReducedMotionGlow] = useState(false);
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);
  const [burst, setBurst] = useState<BurstEffect | null>(null);

  const nextIdRef = useRef(1);
  const spawnIntervalRef = useRef<number | null>(null);
  const stopTimeoutRef = useRef<number | null>(null);
  const clearTimeoutRef = useRef<number | null>(null);
  const burstTimeoutRef = useRef<number | null>(null);
  const popResetTimeoutRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (spawnIntervalRef.current) {
      window.clearInterval(spawnIntervalRef.current);
      spawnIntervalRef.current = null;
    }
    if (stopTimeoutRef.current) {
      window.clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
    if (clearTimeoutRef.current) {
      window.clearTimeout(clearTimeoutRef.current);
      clearTimeoutRef.current = null;
    }
    if (burstTimeoutRef.current) {
      window.clearTimeout(burstTimeoutRef.current);
      burstTimeoutRef.current = null;
    }
    if (popResetTimeoutRef.current) {
      window.clearTimeout(popResetTimeoutRef.current);
      popResetTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const spawnBatch = useCallback((count: number) => {
    const batch: FloatingBubble[] = [];
    for (let i = 0; i < count; i += 1) {
      const id = nextIdRef.current++;
      const sizePx = 18 + Math.random() * 54;
      const swayBase = (Math.random() - 0.5) * 90;
      batch.push({
        id,
        leftPct: 2 + Math.random() * 94,
        sizePx,
        durationMs: 3600 + Math.random() * 2800,
        swayA: `${Math.round(swayBase)}px`,
        swayB: `${Math.round(-swayBase * 0.85)}px`,
        swayC: `${Math.round(swayBase * 0.5)}px`,
        gradient: BUBBLE_GRADIENTS[Math.floor(Math.random() * BUBBLE_GRADIENTS.length)],
      });
    }
    setBubbles((prev) => [...prev.slice(-46), ...batch]);
  }, []);

  const triggerEasterEgg = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    clearTimers();

    // Gentle reduced-motion fallback
    if (prefersReduced) {
      setIsActive(true);
      setReducedMotionGlow(true);
      stopTimeoutRef.current = window.setTimeout(() => {
        setReducedMotionGlow(false);
        setIsActive(false);
      }, 2400);
      return;
    }

    // Tactile pop bounce on the pill itself
    setIsPopped(false);
    window.requestAnimationFrame(() => setIsPopped(true));
    popResetTimeoutRef.current = window.setTimeout(() => setIsPopped(false), 540);

    // Expanding pop ring + scattered particles at the pill center
    const particles = Array.from({ length: 14 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 14 + (Math.random() - 0.5) * 0.3;
      const dist = 42 + Math.random() * 58;
      return {
        id: idx,
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist)}px`,
        size: 5 + Math.random() * 7,
        color: PARTICLE_COLORS[idx % PARTICLE_COLORS.length],
      };
    });

    setBurst({ id: nextIdRef.current++, x: originX, y: originY, particles });
    burstTimeoutRef.current = window.setTimeout(() => setBurst(null), 650);

    // Launch full-screen rising bubble stream for exactly 10 seconds
    setIsActive(true);
    setBubbles([]);
    spawnBatch(10);

    spawnIntervalRef.current = window.setInterval(() => {
      spawnBatch(3);
    }, 340);

    // Stop spawning at exactly 10 seconds, then allow remaining bubbles to full-drain cleanly
    stopTimeoutRef.current = window.setTimeout(() => {
      if (spawnIntervalRef.current) {
        window.clearInterval(spawnIntervalRef.current);
        spawnIntervalRef.current = null;
      }
      // Longest bubble duration is ~6.4s; clear DOM node list cleanly after full drain
      clearTimeoutRef.current = window.setTimeout(() => {
        setIsActive(false);
        setBubbles([]);
      }, 6600);
    }, SHOW_DURATION_MS);
  };

  return (
    <>
      <button
        type="button"
        onClick={triggerEasterEgg}
        data-popped={isPopped ? 'true' : 'false'}
        title="Click for a little surprise"
        aria-label="made by SOUMYADIPTO MUKHERJEE — click to pop bubbles"
        className="credit-bubble-pill inline-flex min-h-[36px] max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-bold tracking-[0.02em] sm:min-h-0 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-xs sm:tracking-[0.03em]"
      >
        <span className="font-medium opacity-90">made by</span>
        <span className="truncate font-extrabold">SOUMYADIPTO MUKHERJEE</span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Expanding pop ring & particle burst */}
            {burst && (
              <div
                className="no-print pointer-events-none fixed inset-0 z-[70] overflow-hidden"
                aria-hidden="true"
              >
                <div
                  key={`ring-${burst.id}`}
                  style={{
                    position: 'fixed',
                    left: `${burst.x}px`,
                    top: `${burst.y}px`,
                    width: '64px',
                    height: '64px',
                    borderRadius: '9999px',
                    border: '2px solid rgba(255, 255, 255, 0.9)',
                    boxShadow: '0 0 18px rgba(192, 132, 252, 0.7)',
                    animation: 'popRingExpand 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                  }}
                />
                {burst.particles.map((p) => (
                  <span
                    key={`p-${burst.id}-${p.id}`}
                    style={
                      {
                        position: 'fixed',
                        left: `${burst.x}px`,
                        top: `${burst.y}px`,
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        borderRadius: '9999px',
                        backgroundColor: p.color,
                        boxShadow: `0 0 8px ${p.color}`,
                        '--tx': p.tx,
                        '--ty': p.ty,
                        animation: 'popParticleScatter 560ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {/* Full-screen floating bubble stream (10 seconds, pointer-events-none) */}
            {isActive && bubbles.length > 0 && (
              <div
                className="no-print pointer-events-none fixed inset-0 z-[65] overflow-hidden transition-opacity duration-500"
                aria-hidden="true"
              >
                {bubbles.map((b) => (
                  <div
                    key={b.id}
                    className="easter-bubble"
                    style={
                      {
                        left: `${b.leftPct}%`,
                        width: `${b.sizePx}px`,
                        height: `${b.sizePx}px`,
                        background: b.gradient,
                        animationDuration: `${b.durationMs}ms`,
                        '--sway-a': b.swayA,
                        '--sway-b': b.swayB,
                        '--sway-c': b.swayC,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {/* Gentle reduced-motion glow fallback */}
            {reducedMotionGlow && (
              <div
                className="no-print pointer-events-none fixed inset-0 z-[65] flex items-end justify-center pb-8"
                aria-hidden="true"
              >
                <div className="rounded-full border border-white/50 bg-violet-500/35 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md shadow-lg">
                  Crafted by Soumyadipto Mukherjee
                </div>
              </div>
            )}
          </>,
          document.body,
        )}
    </>
  );
}
