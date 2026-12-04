import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export type IntroPhase =
  | 'candles'
  | 'prism'
  | 'glide'
  | 'fast-skip'
  | 'complete';

export interface IntroOverlayProps {
  phase: IntroPhase;
  prismSlotRef: RefObject<HTMLDivElement | null>;
  onPrismReveal: () => void;
  onStartGlide: () => void;
  onFastSkip: () => void;
  onComplete: () => void;
}

interface CandleSpec {
  index: number;
  cx: number;
  bodyY: number;
  bodyHeight: number;
  wickTop: number;
  wickBottom: number;
  color: string;
  bullish: boolean;
  delaySec: number;
}

interface LevelLineSpec {
  id: string;
  y: number;
  color: string;
  label: string;
  delaySec: number;
}

const CLOSES: readonly number[] = [
  450, 440, 455, 462, 448, 452, 438, 425, 410, 380, 372, 385, 360, 348, 352,
  320, 305, 310, 282, 265, 250, 236,
];

const CANDLES: readonly CandleSpec[] = CLOSES.map((close, i) => {
  const open = i === 0 ? 450 : CLOSES[i - 1];
  const bullish = close < open;
  const color = bullish ? '#2BE39A' : '#E0614F';
  const rawTop = Math.min(open, close);
  const rawDiff = Math.abs(close - open);
  const bodyHeight = Math.max(4, rawDiff);
  const bodyY = rawDiff === 0 ? rawTop - 2 : rawTop;
  const wickTop = bodyY - 10;
  const wickBottom = bodyY + bodyHeight + 10;
  const cx = 60 + i * 40;
  const delaySec = i < 10 ? 0.2 + i * 0.1 : 2.0 + (i - 10) * 0.13;

  return {
    index: i,
    cx,
    bodyY,
    bodyHeight,
    wickTop,
    wickBottom,
    color,
    bullish,
    delaySec,
  };
});

const LEVEL_LINES: readonly LevelLineSpec[] = [
  { id: 'entry', y: 380, color: '#F4F7F5', label: 'Entry 2642.5', delaySec: 1.4 },
  { id: 'stop', y: 440, color: '#E0614F', label: 'Stop 2637.5', delaySec: 1.6 },
  { id: 'target', y: 236, color: '#2BE39A', label: 'Target 2654.5', delaySec: 1.8 },
];

const WORDMARK_CHARS: readonly string[] = ['P', 'i', 'p', 'V', 'a', 'u', 'l', 't', '.'];

const PRISM_REVEAL_AT_MS = 4300;
const GLIDE_START_AT_MS = 6800;
const GLIDE_UNMOUNT_DELAY_MS = 1050; // 6800 + 1050 = 7850ms
const FAST_SKIP_UNMOUNT_DELAY_MS = 600;

/**
 * Full-screen XAUUSD 15m candlestick intro overlay (z-[9990]) that hands off
 * cleanly to the real Hero 3D refractive crystal prism via an invisible sizing
 * placeholder slot above the PipVault. wordmark and tagline.
 * Strictly scoped (.pv-intro-*) so global styles never leak into the site.
 */
export function IntroOverlay({
  phase,
  prismSlotRef,
  onPrismReveal,
  onStartGlide,
  onFastSkip,
  onComplete,
}: IntroOverlayProps) {
  const [running, setRunning] = useState(false);

  const phaseRef = useRef<IntroPhase>(phase);
  phaseRef.current = phase;

  const exitingRef = useRef(false);
  const completedRef = useRef(false);
  const prismTimerRef = useRef<number | undefined>(undefined);
  const glideTimerRef = useRef<number | undefined>(undefined);
  const unmountTimerRef = useRef<number | undefined>(undefined);

  const clearScheduledTimers = useCallback(() => {
    if (prismTimerRef.current !== undefined) {
      window.clearTimeout(prismTimerRef.current);
      prismTimerRef.current = undefined;
    }
    if (glideTimerRef.current !== undefined) {
      window.clearTimeout(glideTimerRef.current);
      glideTimerRef.current = undefined;
    }
  }, []);

  const triggerGlide = useCallback(() => {
    if (exitingRef.current || completedRef.current) return;
    exitingRef.current = true;
    clearScheduledTimers();
    onStartGlide();

    unmountTimerRef.current = window.setTimeout(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete();
    }, GLIDE_UNMOUNT_DELAY_MS);
  }, [clearScheduledTimers, onStartGlide, onComplete]);

  const triggerSkip = useCallback(() => {
    if (exitingRef.current || completedRef.current) return;
    const current = phaseRef.current;

    if (current === 'prism') {
      // Clicked at/after 4300ms while Hero 3D prism is visible: glide smoothly home
      triggerGlide();
      return;
    }

    if (current === 'candles') {
      // Clicked before 4300ms during candlestick sequence: fast fade + direct prism reveal
      exitingRef.current = true;
      clearScheduledTimers();
      onFastSkip();

      unmountTimerRef.current = window.setTimeout(() => {
        if (completedRef.current) return;
        completedRef.current = true;
        onComplete();
      }, FAST_SKIP_UNMOUNT_DELAY_MS);
    }
  }, [clearScheduledTimers, onFastSkip, onComplete, triggerGlide]);

  // Start exact 0.0s -> 4.3s -> 6.8s -> 7.85s timeline on first live painted frame
  useEffect(() => {
    if (phase === 'complete') return;

    exitingRef.current = false;
    completedRef.current = false;
    setRunning(false);

    let raf2: number | undefined;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setRunning(true);

        prismTimerRef.current = window.setTimeout(() => {
          if (!exitingRef.current && !completedRef.current) {
            onPrismReveal();
          }
        }, PRISM_REVEAL_AT_MS);

        glideTimerRef.current = window.setTimeout(() => {
          triggerGlide();
        }, GLIDE_START_AT_MS);
      });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'Spacebar' ||
        e.key === 'Escape'
      ) {
        e.preventDefault();
        triggerSkip();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2 !== undefined) window.cancelAnimationFrame(raf2);
      clearScheduledTimers();
      if (unmountTimerRef.current !== undefined) {
        window.clearTimeout(unmountTimerRef.current);
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
    // Mount-once choreography while IntroOverlay is active
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'complete') return null;

  const exitAttr =
    phase === 'glide' ? 'glide' : phase === 'fast-skip' ? 'fast-skip' : 'none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PipVault Introduction"
      data-testid="intro-overlay"
      data-intro-phase={phase}
      data-intro-running={running ? 'true' : 'false'}
      data-intro-exit={exitAttr}
      onClick={triggerSkip}
      className="pv-intro-root fixed inset-0 z-[9990] overflow-hidden select-none cursor-pointer"
    >
      {/* Obsidian-emerald stage backdrop (#040806) that dissolves smoothly into #070909 aurora */}
      <div
        aria-hidden="true"
        className="pv-intro-backdrop pointer-events-none absolute inset-0"
      />

      {/* Centered 90vmin radial ambient emerald glow (0.2s -> 2.2s) */}
      <div
        aria-hidden="true"
        className="pv-intro-glow-exit pointer-events-none absolute inset-0"
      >
        <div className="pv-intro-glow absolute left-1/2 top-1/2" />
      </div>

      {/* Full-Screen XAUUSD 15m Candlestick Chart Layer (dims to 0.1 + blur(3px) at 4.1s) */}
      <div
        aria-hidden="true"
        className="pv-intro-chart-wrap pointer-events-none absolute inset-0 flex items-center justify-center p-4 sm:p-8"
      >
        <svg
          id="chart"
          data-testid="intro-xauusd-chart"
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMidYMid meet"
          className="pv-intro-chart w-full h-full max-w-[1160px] max-h-[76vh] overflow-visible"
        >
          {/* Pair & timeframe label at (60, 150) */}
          <text
            x="60"
            y="150"
            fill="#8A9A92"
            fontSize="14"
            fontWeight="500"
            letterSpacing="0.06em"
            className="pv-intro-pair-label"
          >
            {'XAUUSD\u00A0\u00A015m'}
          </text>

          {/* 22 Choreographed Candlesticks */}
          <g data-testid="intro-candles">
            {CANDLES.map((c) => (
              <g
                key={c.index}
                data-candle={c.bullish ? 'bull' : 'bear'}
                className="pv-intro-candle"
                style={{ animationDelay: `${c.delaySec.toFixed(2)}s` }}
              >
                <line
                  x1={c.cx}
                  y1={c.wickTop}
                  x2={c.cx}
                  y2={c.wickBottom}
                  stroke={c.color}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <rect
                  x={c.cx - 12}
                  y={c.bodyY}
                  width="24"
                  height={c.bodyHeight}
                  rx="2"
                  fill={c.color}
                />
              </g>
            ))}
          </g>

          {/* 3 Dashed Horizontal Level Lines + Right-Aligned Labels at x=975 */}
          <g data-testid="intro-levels">
            {LEVEL_LINES.map((level) => (
              <g key={level.id}>
                <line
                  x1="380"
                  y1={level.y}
                  x2="940"
                  y2={level.y}
                  stroke={level.color}
                  strokeWidth="1.25"
                  strokeDasharray="6 6"
                  strokeOpacity={level.id === 'entry' ? '0.68' : '0.82'}
                  className="pv-intro-level-line"
                  style={{ animationDelay: `${level.delaySec}s` }}
                />
                <text
                  x="975"
                  y={level.y - 8}
                  textAnchor="end"
                  fill={level.color}
                  fontSize="13"
                  fontWeight="500"
                  className="pv-intro-level-label tabular-nums"
                  style={{ animationDelay: `${level.delaySec + 0.16}s` }}
                >
                  {level.label}
                </text>
              </g>
            ))}
          </g>

          {/* Buy Pill Badge (fades in at 1.3s) */}
          <g className="pv-intro-buy-pill" data-testid="intro-buy-pill">
            <rect
              x="300"
              y="362"
              width="76"
              height="26"
              rx="13"
              fill="#2BE39A"
            />
            <text
              x="338"
              y="379.5"
              textAnchor="middle"
              fill="#04110B"
              fontSize="13"
              fontWeight="700"
              letterSpacing="0.02em"
            >
              Buy
            </text>
          </g>

          {/* Target-Hit Expanding Emerald Ring Burst at (900, 236) at 3.5s */}
          <circle
            cx="900"
            cy="236"
            r="14"
            fill="none"
            stroke="#2BE39A"
            strokeWidth="2"
            className="pv-intro-burst"
          />
        </svg>
      </div>

      {/* Target-Hit P&L Card (3.5s -> 4.6s) at top: 22%, centered horizontally */}
      <div
        data-testid="intro-pnl-card"
        className="pv-intro-pnl-anchor pointer-events-none absolute left-1/2 top-[22%] z-20 -translate-x-1/2"
      >
        <div className="pv-intro-pnl-card rounded-2xl border border-[#1D3A2D] bg-[rgba(8,20,14,0.85)] px-6 py-3.5 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)]">
          <div className="pv-intro-pnl-value tabular-nums text-[26px] sm:text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#2BE39A]">
            +$600.00
          </div>
          <div className="pv-intro-pnl-sub mt-0.5 text-[13px] font-medium tracking-[0.01em] text-[#8A9A92]">
            +2.4R closed at target
          </div>
        </div>
      </div>

      {/* Centered Brand Lockup: Invisible Sizing Placeholder for Real Hero 3D Prism + Wordmark + Tagline */}
      <div className="pv-intro-center relative z-30 flex h-full w-full flex-col items-center justify-center px-6 text-center">
        {/* Empty invisible sizing slot where the real Hero 3D prism floats via single-element FLIP */}
        <div
          ref={prismSlotRef}
          data-testid="intro-prism-slot"
          aria-hidden="true"
          className="pointer-events-none w-[min(48vw,210px)] aspect-square shrink-0"
        />

        {/* Staggered Wordmark & Tagline (drifts gently down and fades out on Phase 3 exit) */}
        <div
          data-testid="intro-wordmark-block"
          className="pv-intro-copy-exit mt-7 flex flex-col items-center"
        >
          <div
            aria-label="PipVault."
            className="pv-intro-wordmark flex items-baseline justify-center font-extrabold tracking-[-0.035em] text-[#F4F7F5]"
          >
            {WORDMARK_CHARS.map((ch, idx) => (
              <span
                key={`${ch}-${idx}`}
                aria-hidden="true"
                className={`pv-intro-char inline-block ${
                  ch === '.' ? 'text-[#2BE39A]' : 'text-[#F4F7F5]'
                }`}
                style={{ animationDelay: `${(5.2 + idx * 0.045).toFixed(3)}s` }}
              >
                {ch}
              </span>
            ))}
          </div>

          <p className="pv-intro-tagline mt-3.5 text-[16px] sm:text-[18px] font-medium leading-[1.45] tracking-[-0.01em] text-[#F4F7F5]">
            <span>Trade with stillness.</span>{' '}
            <span className="text-[#8A9A92]">Track with precision.</span>
          </p>
        </div>
      </div>

      {/* Sleek Bottom 2px Emerald Progress Line (0s -> 6.8s) */}
      <div
        aria-hidden="true"
        className="pv-intro-progress-exit pointer-events-none absolute bottom-8 inset-x-0 z-30 flex justify-center"
      >
        <div
          className="pv-intro-progress-track h-[2px] overflow-hidden rounded-full bg-[rgba(244,247,245,0.12)]"
          style={{ width: 'min(40vw, 160px)' }}
        >
          <div className="pv-intro-progress-fill h-full w-full origin-left bg-[#2BE39A]" />
        </div>
      </div>
    </div>
  );
}
