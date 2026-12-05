import { useCallback, useEffect, useRef, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { IntroOverlay } from './components/IntroOverlay';
import { FloatingNavbar } from './components/FloatingNavbar';
import { HeroSection } from './components/HeroSection';
import { CommandCenterShowcase } from './components/CommandCenterShowcase';
import { PrecisionShowcaseSection } from './components/PrecisionShowcaseSection';
import { PhilosophyAndCta } from './components/PhilosophyAndCta';
import type { PrismWarmupState } from './components/three/HeroVaultCanvas';
import {
  INITIAL_EQUITY_SERIES,
  INITIAL_TRADES,
  appendTradeToWorkspace,
  type WorkspaceStateSnapshot,
  type WorkspaceTrade,
} from './utils/tradingEngine';

function getInitialIntroDone(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true;
  }
  return false;
}

export default function App() {
  // Single terminal state: stays false through the entire 0s -> 8.1s sequence (zero mid-flight React re-renders)
  const [introDone, setIntroDone] = useState<boolean>(getInitialIntroDone);

  const introActiveRef = useRef<boolean>(!introDone);
  const prismWarmupRef = useRef<PrismWarmupState>({
    ready: false,
    framesRendered: 0,
    listeners: new Set(),
  });
  const heroPrismFlightRef = useRef<HTMLDivElement | null>(null);
  const heroCopyRef = useRef<HTMLDivElement | null>(null);
  const heroCtaRef = useRef<HTMLDivElement | null>(null);
  const navbarRef = useRef<HTMLElement | null>(null);

  const [activeSection, setActiveSection] = useState<string>('workspace');
  const [privacyHidden, setPrivacyHidden] = useState<boolean>(false);

  const [workspace, setWorkspace] = useState<WorkspaceStateSnapshot>({
    balance: 13200,
    todayPnl: 500,
    todayPct: 5.0,
    todayR: 2.0,
    trades: INITIAL_TRADES,
    equitySeries: INITIAL_EQUITY_SERIES,
  });

  const handleIntroComplete = useCallback(() => {
    introActiveRef.current = false;
    setIntroDone(true);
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

  // Track visible section on scroll for header active link
  useEffect(() => {
    const ids = ['workspace', 'precision', 'philosophy'];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (introActiveRef.current) return;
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

  return (
    <div
      data-intro-active={introDone ? 'false' : 'true'}
      className="relative isolate min-h-screen text-[#F8FAFC] selection:bg-emerald-500/30 selection:text-emerald-100"
    >
      {/* Living Obsidian-and-Emerald Aurora Canvas + Outer-Margin Candlesticks */}
      <AmbientBackdrop />

      {/* Minimal Floating Glass Header (hidden during intro, glides in imperatively 450ms into glide) */}
      <FloatingNavbar
        activeSection={activeSection}
        onSelectSection={scrollToSection}
        navbarRef={navbarRef}
        introDone={introDone}
      />

      {/* Zero stacking-context trap on <main> so Hero 3D prism elevates cleanly to z-[9995] */}
      <main>
        <HeroSection
          introDone={introDone}
          introActiveRef={introActiveRef}
          prismWarmupRef={prismWarmupRef}
          heroPrismFlightRef={heroPrismFlightRef}
          heroCopyRef={heroCopyRef}
          heroCtaRef={heroCtaRef}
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

        <PhilosophyAndCta introActiveRef={introActiveRef} />
      </main>

      {/* XAUUSD 15m -> 8-Shard Assembly -> Real Hero 3D Prism FLIP Intro (mounted after Hero so all refs are attached in useLayoutEffect; unmounts cleanly at 8100ms) */}
      {!introDone && (
        <IntroOverlay
          heroPrismFlightRef={heroPrismFlightRef}
          heroCopyRef={heroCopyRef}
          heroCtaRef={heroCtaRef}
          navbarRef={navbarRef}
          introActiveRef={introActiveRef}
          prismWarmupRef={prismWarmupRef}
          onComplete={handleIntroComplete}
        />
      )}
    </div>
  );
}
