import { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'precision', label: 'Precision' },
  { id: 'philosophy', label: 'Philosophy' },
];

interface FloatingNavbarProps {
  activeSection: string;
  onSelectSection: (sectionId: string) => void;
  onOpenJournal: () => void;
  revealState?: 'hidden' | 'glide-in' | 'fast-in' | 'visible';
}

/**
 * Minimal centered floating glass pill header:
 * Left: PipVault. | Center: Workspace, Precision, Philosophy | Right: solid white Open Journal ->
 */
export function FloatingNavbar({
  activeSection,
  onSelectSection,
  onOpenJournal,
  revealState = 'visible',
}: FloatingNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (id: string) => {
    setMobileOpen(false);
    onSelectSection(id);
  };

  const isHidden = revealState === 'hidden';
  const navTransition =
    revealState === 'glide-in'
      ? 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1) 300ms, opacity 650ms cubic-bezier(0.22, 1, 0.36, 1) 300ms'
      : revealState === 'fast-in'
        ? 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1) 120ms, opacity 500ms cubic-bezier(0.22, 1, 0.36, 1) 120ms'
        : undefined;

  return (
    <header
      data-testid="floating-navbar"
      aria-hidden={isHidden ? true : undefined}
      className="fixed top-5 inset-x-0 z-40 px-4 sm:px-6 pointer-events-none"
      style={{
        opacity: isHidden ? 0 : 1,
        transform: isHidden ? 'translate3d(0, -10px, 0)' : 'translate3d(0, 0, 0)',
        transition: navTransition,
        willChange: revealState === 'visible' ? undefined : 'transform, opacity',
      }}
    >
      <div
        className={`max-w-3xl mx-auto ${
          isHidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <div className="pv-nav-glass rounded-full px-5 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Clean Brand Wordmark */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display font-bold text-[18px] tracking-[-0.025em] text-[#F8FAFC] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded-full px-1"
          >
            PipVault<span className="text-[#10B981]">.</span>
          </a>

          {/* Zone 2: 3 Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id);
                  }}
                  className={`text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded-md px-1 py-0.5 ${
                    isActive
                      ? 'text-[#F8FAFC]'
                      : 'text-[#8B989E] hover:text-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Crisp Solid White Primary Pill Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenJournal}
              className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold text-[#070909] bg-[#FFFFFF] hover:bg-emerald-50 transition-[transform,opacity,background-color,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <span>Open Journal</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full text-[#CBD5E1] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden mt-2.5 pv-glass-elevated rounded-2xl p-3 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-4 py-2.5 rounded-xl text-[14px] font-medium transition-colors cursor-pointer ${
                  activeSection === item.id
                    ? 'bg-white/[0.07] text-[#F8FAFC]'
                    : 'text-[#8B989E] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
