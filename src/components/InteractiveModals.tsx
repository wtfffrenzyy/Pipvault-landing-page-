import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Command,
  Eye,
  Focus,
  Layers,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  validateOnboardingEmail,
  type CalculatorSymbol,
} from '../utils/tradingEngine';

interface CommandAction {
  id: string;
  label: string;
  hint: string;
  icon: typeof Layers;
  onRun: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (sectionId: string) => void;
  onTogglePrivacy: () => void;
  onToggleZenMode: () => void;
  onSelectInstrument: (sym: CalculatorSymbol) => void;
  onOpenLaunch: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  onNavigate,
  onTogglePrivacy,
  onToggleZenMode,
  onSelectInstrument,
  onOpenLaunch,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;

  const actions: CommandAction[] = [
    {
      id: 'jump-workspace',
      label: 'Jump to 3D Command Center',
      hint: 'Workspace',
      icon: Layers,
      onRun: () => onNavigate('workspace'),
    },
    {
      id: 'jump-calc-xau',
      label: 'Quick-Log XAUUSD (Gold) Trade',
      hint: 'Calculator',
      icon: Calculator,
      onRun: () => {
        onSelectInstrument('XAUUSD');
        onNavigate('calculator');
      },
    },
    {
      id: 'jump-calc-nas',
      label: 'Quick-Log NAS100 Index Trade',
      hint: 'Calculator',
      icon: Calculator,
      onRun: () => {
        onSelectInstrument('NAS100');
        onNavigate('calculator');
      },
    },
    {
      id: 'jump-guardrails',
      label: 'Inspect Prop Firm Daily Guardrail',
      hint: 'Risk',
      icon: ShieldCheck,
      onRun: () => onNavigate('guardrails'),
    },
    {
      id: 'toggle-privacy',
      label: 'Toggle Account Balance Privacy Mask',
      hint: 'Privacy',
      icon: Eye,
      onRun: () => {
        onTogglePrivacy();
        onNavigate('workspace');
      },
    },
    {
      id: 'toggle-zen',
      label: 'Toggle Zen Focus Mode',
      hint: 'Key F',
      icon: Focus,
      onRun: () => onToggleZenMode(),
    },
    {
      id: 'launch-app',
      label: 'Open PipVault Workspace Onboarding',
      hint: 'Launch',
      icon: ArrowRight,
      onRun: () => onOpenLaunch(),
    },
  ];

  const filtered = actions.filter((a) =>
    `${a.label} ${a.hint}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PipVault Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/75"
      onClick={onClose}
    >
      <div
        className="pv-glass-elevated w-full max-w-lg rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, symbol, or workspace section..."
            aria-label="Search PipVault commands"
            className="flex-1 bg-transparent text-[14px] text-[#F8FAFC] placeholder:text-[#8B989E] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-lg text-[#8B989E] hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2 max-h-[320px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#8B989E]">
              No matching commands found.
            </div>
          ) : (
            filtered.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    action.onRun();
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left text-[13.5px] text-[#E2E8F0] hover:bg-emerald-500/[0.12] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
                    <span>{action.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#8B989E]">{action.hint}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11.5px] text-[#8B989E]">
          <span className="inline-flex items-center gap-1.5">
            <Command className="w-3 h-3 text-[#34D399]" />
            PipVault Quick Command
          </span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
}

interface LaunchWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
}

const PROP_DESKS = ['FTMO', 'FundedNext', 'Topstep', 'Personal Live'] as const;
const ACCOUNT_SIZES = ['$10,000', '$50,000', '$100,000', '$200,000'] as const;

export function LaunchWorkspaceModal({ open, onClose }: LaunchWorkspaceModalProps) {
  const [email, setEmail] = useState('');
  const [desk, setDesk] = useState<(typeof PROP_DESKS)[number]>('FTMO');
  const [size, setSize] = useState<(typeof ACCOUNT_SIZES)[number]>('$100,000');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setError(null);
      setSubmitted(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateOnboardingEmail(email);
    if (!res.valid) {
      setError(res.emailError);
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Open PipVault Workspace"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
    >
      <div
        className="pv-glass-elevated w-full max-w-md rounded-2xl p-6 sm:p-7 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close workspace dialog"
          className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-[#8B989E] hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="py-4 text-center flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-[#34D399] mb-4">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-[22px] text-[#F8FAFC] tracking-tight">
              Workspace Provisioned
            </h3>
            <p className="mt-2 text-[14px] text-[#8B989E] leading-relaxed">
              Your <span className="text-[#F8FAFC] font-medium">{desk}</span> ({size}) command
              desk invite has been sent to{' '}
              <span className="text-[#34D399] font-mono">{email}</span>.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-6 py-2.5 rounded-full text-[13.5px] font-semibold text-[#070909] bg-[#FFFFFF] hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              Return to Showcase
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="text-[11.5px] font-medium tracking-[0.14em] uppercase text-[#10B981] mb-2">
              Start Journaling Free
            </p>
            <h3 className="font-display font-bold text-[22px] text-[#F8FAFC] tracking-[-0.02em]">
              Configure Your PipVault Desk
            </h3>
            <p className="mt-1.5 text-[13.5px] text-[#8B989E]">
              Pre-load your prop firm daily guardrail and auto-P&amp;L presets in 10 seconds.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="pv-onboard-email"
                  className="block text-[12px] font-medium text-[#CBD5E1] mb-1.5"
                >
                  Work or Trader Email
                </label>
                <input
                  id="pv-onboard-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="trader@executiondesk.com"
                  className="w-full px-3.5 py-2.5 rounded-xl pv-inset focus:border-emerald-400/60 focus:outline-none text-[14px] text-[#F8FAFC] placeholder:text-[#64748B]"
                />
                {error && (
                  <p role="alert" className="mt-1.5 text-[12px] text-rose-400">
                    {error}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-[12px] font-medium text-[#CBD5E1] mb-1.5">
                  Primary Prop Desk
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PROP_DESKS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={desk === item}
                      onClick={() => setDesk(item)}
                      className={`py-2 px-3 rounded-xl text-[12.5px] font-medium border transition-colors cursor-pointer ${
                        desk === item
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-[#34D399]'
                          : 'bg-white/[0.03] border-white/[0.07] text-[#8B989E] hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[12px] font-medium text-[#CBD5E1] mb-1.5">
                  Account Size
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {ACCOUNT_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      aria-pressed={size === sz}
                      onClick={() => setSize(sz)}
                      className={`py-2 rounded-xl font-mono text-[11.5px] font-medium border transition-colors cursor-pointer tabular-nums ${
                        size === sz
                          ? 'bg-white/[0.12] border-white/25 text-[#F8FAFC]'
                          : 'bg-white/[0.03] border-white/[0.06] text-[#8B989E] hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-[14px] font-semibold text-[#070909] bg-[#FFFFFF] hover:bg-emerald-50 shadow-[0_0_28px_-6px_rgba(16,185,129,0.65)] transition-colors cursor-pointer"
            >
              <span>Create Free Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
