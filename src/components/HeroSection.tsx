import { useRef } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { HeroVaultCanvas } from './three/HeroVaultCanvas';
import type { IntroPhase } from './IntroOverlay';

export interface PrismFlipCoords {
  dx: number;
  dy: number;
  introScale: number;
  measured: boolean;
}

interface HeroSectionProps {
  introPhase: IntroPhase;
  prismWrapperRef: RefObject<HTMLDivElement | null>;
  prismCoords: PrismFlipCoords;
  onEnterPipVault: () => void;
  onExploreWorkspace: () => void;
}

const EASE_LUX = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Sculptural 3D Hero Section with massive breathing room:
 * - Single existing 3D Refractive Crystal Monolith centerpiece (never duplicated or reset)
 * - Elevates ONLY the Hero 3D prism wrapper (z-[9995]) onto the IntroOverlay during Phase 2,
 *   then glides smoothly back to translate3d(0, 0, 0) scale(1) in Phase 3
 * - Editorial display headline: "Trade with stillness." / "Track with precision."
 * - Restrained one-sentence subtitle
 * - Single primary solid white CTA paired with a quiet Explore Workspace link
 */
export function HeroSection({
  introPhase,
  prismWrapperRef,
  prismCoords,
  onEnterPipVault,
  onExploreWorkspace,
}: HeroSectionProps) {
  const pointerRef = useRef({ x: 0, y: 0 });
  const boostRef = useRef(0);

  const isIntroRunning = introPhase !== 'complete';
  const hideHeroCopy = introPhase === 'candles' || introPhase === 'prism';

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (isIntroRunning) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current.x = Math.max(-1, Math.min(1, nx));
    pointerRef.current.y = Math.max(-1, Math.min(1, ny));
  };

  const handleMouseLeave = () => {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
  };

  // Single-element FLIP GPU transform & opacity for the real Hero 3D prism
  const prismStyle: CSSProperties = (() => {
    if (introPhase === 'complete') {
      return {};
    }

    const { dx, dy, introScale } = prismCoords;

    if (introPhase === 'candles') {
      return {
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${(introScale * 0.82).toFixed(4)})`,
        opacity: 0,
        pointerEvents: 'none',
        willChange: 'transform, opacity',
      };
    }

    if (introPhase === 'prism') {
      return {
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${introScale.toFixed(4)})`,
        opacity: 1,
        transition: `transform 900ms ${EASE_LUX}, opacity 900ms ${EASE_LUX}`,
        pointerEvents: 'none',
        willChange: 'transform, opacity',
      };
    }

    if (introPhase === 'glide') {
      return {
        transform: 'translate3d(0, 0, 0) scale(1)',
        opacity: 1,
        transition: `transform 900ms ${EASE_LUX}, opacity 900ms ${EASE_LUX}`,
        pointerEvents: 'none',
        willChange: 'transform, opacity',
      };
    }

    // fast-skip (clicked before 4.3s): smoothly bring prism directly to Hero coordinates over 550ms
    return {
      transform: 'translate3d(0, 0, 0) scale(1)',
      opacity: 1,
      transition: `transform 550ms ${EASE_LUX}, opacity 550ms ${EASE_LUX}`,
      pointerEvents: 'none',
      willChange: 'transform, opacity',
    };
  })();

  // Hero Headline + Subcopy arrival (Phase 3: 300ms -> 950ms)
  const copyStyle: CSSProperties =
    introPhase === 'complete'
      ? {}
      : hideHeroCopy
        ? {
            opacity: 0,
            transform: 'translate3d(0, 16px, 0)',
            pointerEvents: 'none',
            willChange: 'transform, opacity',
          }
        : introPhase === 'glide'
          ? {
              opacity: 1,
              transform: 'translate3d(0, 0, 0)',
              transition: `transform 650ms ${EASE_LUX} 300ms, opacity 650ms ${EASE_LUX} 300ms`,
              willChange: 'transform, opacity',
            }
          : {
              opacity: 1,
              transform: 'translate3d(0, 0, 0)',
              transition: `transform 500ms ${EASE_LUX} 120ms, opacity 500ms ${EASE_LUX} 120ms`,
              willChange: 'transform, opacity',
            };

  // Hero CTAs arrival (Phase 3: 300ms -> 950ms)
  const ctaStyle: CSSProperties =
    introPhase === 'complete'
      ? {}
      : hideHeroCopy
        ? {
            opacity: 0,
            transform: 'translate3d(0, 12px, 0)',
            pointerEvents: 'none',
            willChange: 'transform, opacity',
          }
        : introPhase === 'glide'
          ? {
              opacity: 1,
              transform: 'translate3d(0, 0, 0)',
              transition: `transform 650ms ${EASE_LUX} 340ms, opacity 650ms ${EASE_LUX} 340ms`,
              willChange: 'transform, opacity',
            }
          : {
              opacity: 1,
              transform: 'translate3d(0, 0, 0)',
              transition: `transform 500ms ${EASE_LUX} 160ms, opacity 500ms ${EASE_LUX} 160ms`,
              willChange: 'transform, opacity',
            };

  return (
    <section
      id="hero"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative min-h-[88vh] flex flex-col items-center justify-center pt-28 pb-16 sm:pt-32 sm:pb-20 ${
        isIntroRunning ? 'overflow-visible' : 'overflow-x-clip'
      }`}
    >
      <div className="max-w-5xl mx-auto px-6 w-full flex flex-col items-center text-center">
        {/* Single Sculptural 3D Refractive Crystal Monolith Centerpiece (elevated to z-[9995] only during intro) */}
        <div
          ref={prismWrapperRef}
          data-testid="hero-prism-wrapper"
          data-prism-phase={introPhase}
          className={`relative w-full max-w-[460px] h-[270px] sm:h-[320px] md:h-[350px] mx-auto ${
            isIntroRunning ? 'z-[9995]' : ''
          }`}
          style={prismStyle}
        >
          <HeroVaultCanvas pointerRef={pointerRef} boostRef={boostRef} />
        </div>

        {/* Editorial Hero Typography */}
        <div className="mt-4 sm:mt-6 max-w-3xl mx-auto">
          <div data-testid="hero-copy-block" style={copyStyle}>
            <h1
              className="font-display font-semibold tracking-tight text-5xl md:text-7xl leading-[1.06] text-[#F8FAFC]"
              style={{ textWrap: 'balance' }}
            >
              Trade with stillness.
              <span className="block mt-1 bg-gradient-to-r from-[#E2E8F0] via-[#A7F3D0] to-[#10B981] bg-clip-text text-transparent">
                Track with precision.
              </span>
            </h1>

            <p className="mt-6 text-[16px] sm:text-[17.5px] leading-[1.65] text-[#8B989E] max-w-lg mx-auto">
              The minimalist trading command center for disciplined execution, automated
              P&amp;L math, and real-time drawdown protection.
            </p>
          </div>

          {/* Single Primary Solid White CTA + Quiet Text Link */}
          <div
            data-testid="hero-cta-block"
            style={ctaStyle}
            className="mt-9 flex flex-wrap items-center justify-center gap-6 sm:gap-8"
          >
            <button
              type="button"
              onClick={onEnterPipVault}
              onMouseEnter={() => {
                boostRef.current = 1;
              }}
              onMouseLeave={() => {
                boostRef.current = 0;
              }}
              className="group inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full text-[14.5px] font-semibold text-[#070909] bg-[#FFFFFF] hover:bg-emerald-50 shadow-[0_0_40px_-10px_rgba(16,185,129,0.55)] transition-[transform,opacity,background-color,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <span>Enter PipVault</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onExploreWorkspace}
              className="group inline-flex items-center gap-2 text-[14.5px] font-medium text-[#8B989E] hover:text-[#F8FAFC] transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded-full px-2 py-1"
            >
              <span>Explore Workspace</span>
              <ArrowDown
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
