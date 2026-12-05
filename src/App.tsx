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

  // Track visible section, auto-pause offscreen section animations, run one-shot scroll reveals,
  // and toggle binary 24px scrolled navbar class + active-scroll aurora pause with ZERO setState on scroll
  useEffect(() => {
    const ids = ['workspace', 'precision', 'philosophy'];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    // 1. Active nav link observer (only updates state when crossing into a new section)
    const navObserver = new IntersectionObserver(
      (entries) => {
        if (introActiveRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const nextId = visible[0]?.target.id;
        if (nextId) {
          setActiveSection((prev) => (prev === nextId ? prev : nextId));
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.1, 0.35] }
    );
    elements.forEach((el) => navObserver.observe(el));

    // 2. Shared offscreen animation pause observer for all below-the-fold animated sections
    const animatedSections = Array.from(
      document.querySelectorAll<HTMLElement>('[data-animated-section="true"]')
    );
    animatedSections.forEach((sec) => {
      sec.dataset.inView = 'false';
      sec.classList.add('pv-section-offscreen');
    });
    const offscreenObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          const visible = entry.isIntersecting;
          el.dataset.inView = visible ? 'true' : 'false';
          el.classList.toggle('pv-section-offscreen', !visible);
        });
      },
      { rootMargin: '120px 0px', threshold: 0 }
    );
    animatedSections.forEach((sec) => offscreenObserver.observe(sec));

    // 3. Single one-shot scroll-reveal observer (threshold: 0.12, adds .revealed once & immediately unobserves)
    const revealTargets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-scroll-reveal]')
    );
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let revealObserver: IntersectionObserver | null = null;
    if (reducedMotion) {
      revealTargets.forEach((el) => el.classList.add('revealed'));
    } else {
      revealObserver = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('revealed');
            obs.unobserve(entry.target);
          });
        },
        { threshold: 0.12 }
      );
      revealTargets.forEach((el) => revealObserver?.observe(el));
    }

    // 4. Passive scroll listener: binary 24px navbar class toggle + active-scroll background pause (zero setState)
    let lastScrolled = window.scrollY > 24;
    navbarRef.current?.classList.toggle('pv-nav-scrolled', lastScrolled);
    let scrollIdleTimer: number | undefined;
    let isScrolling = false;

    const onScroll = () => {
      const scrolledNow = window.scrollY > 24;
      if (scrolledNow !== lastScrolled) {
        lastScrolled = scrolledNow;
        navbarRef.current?.classList.toggle('pv-nav-scrolled', scrolledNow);
      }
      if (!isScrolling) {
        isScrolling = true;
        document.body.classList.add('pv-scrolling');
      }
      if (scrollIdleTimer !== undefined) {
        window.clearTimeout(scrollIdleTimer);
      }
      scrollIdleTimer = window.setTimeout(() => {
        isScrolling = false;
        document.body.classList.remove('pv-scrolling');
      }, 160);
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      navObserver.disconnect();
      offscreenObserver.disconnect();
      revealObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (scrollIdleTimer !== undefined) {
        window.clearTimeout(scrollIdleTimer);
      }
      document.body.classList.remove('pv-scrolling');
    };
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
