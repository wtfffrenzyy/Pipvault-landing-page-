import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { IntroOverlay, type IntroPhase } from './components/IntroOverlay';
import { FloatingNavbar } from './components/FloatingNavbar';
import { HeroSection, type PrismFlipCoords } from './components/HeroSection';
import { CommandCenterShowcase } from './components/CommandCenterShowcase';
import { PrecisionShowcaseSection } from './components/PrecisionShowcaseSection';
import { PhilosophyAndCta } from './components/PhilosophyAndCta';
import { LaunchWorkspaceModal } from './components/InteractiveModals';
import {
  INITIAL_EQUITY_SERIES,
  INITIAL_TRADES,
  appendTradeToWorkspace,
  type WorkspaceStateSnapshot,
  type WorkspaceTrade,
} from './utils/tradingEngine';

function getInitialIntroPhase(): IntroPhase {
  if (typeof window === 'undefined') return 'candles';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'complete';
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'complete';
  }
  return 'candles';
}

export default function App() {
  const [introPhase, setIntroPhase] = useState<IntroPhase>(getInitialIntroPhase);
  const [prismCoords, setPrismCoords] = useState<PrismFlipCoords>({
    dx: 0,
    dy: 0,
    introScale: 0.75,
    measured: false,
  });

  const introPrismSlotRef = useRef<HTMLDivElement | null>(null);
  const heroPrismWrapperRef = useRef<HTMLDivElement | null>(null);

  const [activeSection, setActiveSection] = useState<string>('workspace');
  const [privacyHidden, setPrivacyHidden] = useState<boolean>(false);
  const [launchOpen, setLaunchOpen] = useState<boolean>(false);

  const [workspace, setWorkspace] = useState<WorkspaceStateSnapshot>({
    balance: 13200,
    todayPnl: 500,
    todayPct: 5.0,
    todayR: 2.0,
    trades: INITIAL_TRADES,
    equitySeries: INITIAL_EQUITY_SERIES,
  });

  const isIntroActive = introPhase !== 'complete';

  // Lock window scroll at top (0, 0) & body overflow hidden strictly while intro is active
  useLayoutEffect(() => {
    if (!isIntroActive) return;
    window.scrollTo(0, 0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isIntroActive]);

  // Measure exact FLIP coordinates with zero transform on Hero prism wrapper, and re-measure on resize
  useLayoutEffect(() => {
    if (introPhase !== 'candles' && introPhase !== 'prism') return;

    const measure = () => {
      const heroEl = heroPrismWrapperRef.current;
      const slotEl = introPrismSlotRef.current;
      if (!heroEl || !slotEl) return;

      const prevTransform = heroEl.style.transform;
      const prevTransition = heroEl.style.transition;
      heroEl.style.transition = 'none';
      heroEl.style.transform = 'none';

      const heroRect = heroEl.getBoundingClientRect();
      const slotRect = slotEl.getBoundingClientRect();

      heroEl.style.transform = prevTransform;
      heroEl.style.transition = prevTransition;

      if (heroRect.height <= 0 || slotRect.height <= 0) return;

      const dx =
        slotRect.left + slotRect.width / 2 - (heroRect.left + heroRect.width / 2);
      const dy =
        slotRect.top + slotRect.height / 2 - (heroRect.top + heroRect.height / 2);
      const introScale = Math.min(
        Math.max(slotRect.height / heroRect.height, 0.65),
        1.15
      );

      setPrismCoords((prev) => {
        if (
          prev.measured &&
          Math.abs(prev.dx - dx) < 0.5 &&
          Math.abs(prev.dy - dy) < 0.5 &&
          Math.abs(prev.introScale - introScale) < 0.002
        ) {
          return prev;
        }
        return { dx, dy, introScale, measured: true };
      });
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
    };
  }, [introPhase]);

  const handlePrismReveal = useCallback(() => {
    setIntroPhase((prev) => (prev === 'candles' ? 'prism' : prev));
  }, []);

  const handleStartGlide = useCallback(() => {
    setIntroPhase((prev) => (prev === 'complete' ? prev : 'glide'));
  }, []);

  const handleFastSkip = useCallback(() => {
    setIntroPhase((prev) => (prev === 'complete' ? prev : 'fast-skip'));
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroPhase('complete');
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleLogTradeToWorkspace = useCallback(
    (trade: Omit<WorkspaceTrade, 'id' | 'date'>) => {
      setWorkspace((prev) => appendTradeToWorkspace(prev, trade));
    },
    []
  );

  // Escape closes onboarding modal cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLaunchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Track visible section on scroll for header active link
  useEffect(() => {
    const ids = ['workspace', 'precision', 'philosophy'];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.1, 0.35] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const navRevealState =
    introPhase === 'complete'
      ? 'visible'
      : introPhase === 'glide'
        ? 'glide-in'
        : introPhase === 'fast-skip'
          ? 'fast-in'
          : 'hidden';

  return (
    <div
      data-intro-active={isIntroActive ? 'true' : 'false'}
      data-intro-phase={introPhase}
      className="relative isolate min-h-screen text-[#F8FAFC] selection:bg-emerald-500/30 selection:text-emerald-100"
    >
      {/* Living Obsidian-and-Emerald Aurora Canvas + Outer-Margin Candlesticks */}
      <AmbientBackdrop />

      {/* XAUUSD 15m Intro Overlay (z-[9990]) handing off to the real Hero 3D prism */}
      {isIntroActive && (
        <IntroOverlay
          phase={introPhase}
          prismSlotRef={introPrismSlotRef}
          onPrismReveal={handlePrismReveal}
          onStartGlide={handleStartGlide}
          onFastSkip={handleFastSkip}
          onComplete={handleIntroComplete}
        />
      )}

      {/* Minimal Floating Glass Header (hidden during intro, glides in during Phase 3) */}
      <FloatingNavbar
        activeSection={activeSection}
        onSelectSection={scrollToSection}
        onOpenJournal={() => setLaunchOpen(true)}
        revealState={navRevealState}
      />

      {/* Zero stacking-context trap on <main> so Hero 3D prism elevates cleanly to z-[9995] */}
      <main>
        <HeroSection
          introPhase={introPhase}
          prismWrapperRef={heroPrismWrapperRef}
          prismCoords={prismCoords}
          onEnterPipVault={() => setLaunchOpen(true)}
          onExploreWorkspace={() => scrollToSection('workspace')}
        />

        <CommandCenterShowcase
          workspace={workspace}
          privacyHidden={privacyHidden}
          onTogglePrivacy={() => setPrivacyHidden((prev) => !prev)}
        />

        <PrecisionShowcaseSection
          accountBalance={workspace.balance}
          onLogTradeToWorkspace={handleLogTradeToWorkspace}
        />

        <PhilosophyAndCta onLaunchPipVault={() => setLaunchOpen(true)} />
      </main>

      <LaunchWorkspaceModal open={launchOpen} onClose={() => setLaunchOpen(false)} />
    </div>
  );
}
