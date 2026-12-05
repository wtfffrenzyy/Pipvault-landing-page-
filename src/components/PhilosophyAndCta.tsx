import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { EDITORIAL_PAUSE_QUOTES, getNextQuoteIndex } from '../utils/tradingEngine';
import { PIPVAULT_APP_URL } from '../constants/links';

interface PhilosophyAndCtaProps {
  introActiveRef?: MutableRefObject<boolean>;
}

/**
 * Section 7: Inspiring Editorial Quote Pause & Architectural Closing CTA
 * - Quiet Quote Moment (py-28): centered, borderless editorial typography cycling smoothly every 6s
 *   strictly when visible in viewport, framed only by a single thin 32px emerald horizontal rule.
 * - Closing CTA: clean focal glass wide panel with subtle emerald top rim light,
 *   headline "Built for the quiet minority who follow their plan.", solid white "Launch PipVault ->" button.
 * - Minimal single-line footer: "PipVault. · Precision Trading Journal".
 */
export function PhilosophyAndCta({ introActiveRef }: PhilosophyAndCtaProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (introActiveRef?.current) return;
      if (sectionRef.current?.dataset.inView !== 'true') return;
      setQuoteIdx((prev) => getNextQuoteIndex(prev, EDITORIAL_PAUSE_QUOTES.length));
    }, 6000);
    return () => window.clearInterval(interval);
  }, [introActiveRef]);

  const currentQuote = EDITORIAL_PAUSE_QUOTES[quoteIdx];

  return (
    <section
      id="philosophy"
      ref={sectionRef}
      data-animated-section="true"
      className="pv-below-fold relative scroll-mt-24"
    >
      {/* Quiet Editorial Quote Pause (py-28, borderless, framed only by 32px emerald hairline) */}
      <div className="py-28 px-6">
        <div
          data-testid="editorial-quote-pause"
          className="max-w-3xl mx-auto text-center flex flex-col items-center"
        >
          {/* Single thin 32px emerald horizontal rule */}
          <div
            aria-hidden="true"
            className="w-8 h-px bg-[#10B981]/80 mb-10"
          />

          <div className="min-h-[96px] sm:min-h-[84px] flex items-center justify-center overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.blockquote
                key={quoteIdx}
                data-testid="editorial-quote-text"
                initial={{ opacity: 0, y: 12 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
                }}
                exit={{
                  opacity: 0,
                  y: -12,
                  transition: { duration: 0.28, ease: [0.4, 0, 1, 1] },
                }}
                className="font-display font-medium tracking-[-0.025em] text-[clamp(1.55rem,3.2vw,2.45rem)] leading-[1.3] text-[#F8FAFC]"
                style={{ textWrap: 'balance' }}
              >
                &ldquo;{currentQuote}&rdquo;
              </motion.blockquote>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Architectural Closing CTA */}
      <div className="max-w-5xl mx-auto px-6 pb-20">
        <div
          data-scroll-reveal="up"
          className="pv-glass-elevated pv-scroll-reveal relative rounded-2xl px-8 py-16 sm:px-14 sm:py-20 text-center overflow-hidden"
        >
          {/* Subtle emerald top rim light */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent"
          />

          {/* Pre-feathered ambient top emerald halo (zero live blur) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, rgba(16, 185, 129, 0.05) 42%, transparent 70%)',
            }}
          />

          <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
            <h2
              className="font-display font-semibold tracking-[-0.03em] text-[clamp(2rem,4vw,3.15rem)] leading-[1.1] text-[#F8FAFC]"
              style={{ textWrap: 'balance' }}
            >
              Built for the quiet minority who follow their plan.
            </h2>

            <a
              href={PIPVAULT_APP_URL}
              data-testid="closing-launch-cta"
              className="group mt-9 inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full text-[14.5px] font-semibold text-[#070909] bg-[#FFFFFF] hover:bg-emerald-50 shadow-[0_0_40px_-10px_rgba(16,185,129,0.55)] transition-[transform,opacity,background-color,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <span>Launch PipVault</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </div>

      {/* Minimal Single-Line Footer */}
      <footer className="max-w-5xl mx-auto px-6 pb-12 pt-4 text-center">
        <p className="text-[13px] text-[#8B989E]">
          <span className="font-display font-bold text-[#F8FAFC]">
            PipVault<span className="text-[#10B981]">.</span>
          </span>
          <span aria-hidden="true" className="mx-2 text-white/25">
            ·
          </span>
          <span>Precision Trading Journal</span>
        </p>
      </footer>
    </section>
  );
}
