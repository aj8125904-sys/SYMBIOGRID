import { X } from 'lucide-react';

export type AppRouteKey =
  | 'overview'
  | 'schedule'
  | 'exchange'
  | 'themes'
  | 'twin'
  | 'optimizer'
  | 'ledger'
  | 'blueprint'
  | 'contact';

interface MoodMenuOverlayProps {
  isOpen: boolean;
  activeTab: AppRouteKey;
  onSelect: (tab: AppRouteKey) => void;
  onClose: () => void;
  onOpenAuth: () => void;
  onReplayIntro: () => void;
  isSignedIn: boolean;
}

const MENU_ITEMS: Array<{ key: AppRouteKey; label: string; sub: string }> = [
  { key: 'overview', label: 'HOME', sub: 'Overview & Active Streams' },
  { key: 'schedule', label: 'LIVE OPS', sub: 'Dispatch Timeline & Hourly Grid' },
  { key: 'exchange', label: 'STREAMS', sub: 'Marketplace & Auto-Match Scoring' },
  { key: 'themes', label: 'SOLUTIONS', sub: 'Capabilities, FAQ & Compliance' },
  { key: 'twin', label: '3D TWIN', sub: 'Interactive Plant Corridor' },
  { key: 'optimizer', label: 'OPTIMIZER', sub: 'ROI Curves, Sankey & BRSR PDF' },
  { key: 'ledger', label: 'LEDGER', sub: 'SHA-256 Credits & ESP32 Telemetry' },
  { key: 'blueprint', label: 'EDGE KIT', sub: '₹29,000 Hardware & 90-Day Rollout' },
  { key: 'contact', label: 'CONTACT', sub: 'Regional Ops & Site Audit' },
];

export function MoodMenuOverlay({
  isOpen,
  activeTab,
  onSelect,
  onClose,
  onOpenAuth,
  onReplayIntro,
  isSignedIn,
}: MoodMenuOverlayProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between mood-mandala-bg bg-[#120B38] p-6 sm:p-10 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="SymbioGrid Full Navigation Menu"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="font-poster text-2xl sm:text-3xl text-[#FDE9B6] tracking-wider">
          SYMBIOGRID
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="w-12 h-12 rounded-full bg-[#F8CA48] text-[#120B38] flex items-center justify-center hover:bg-[#FFD966] mood-ticket-shadow transition-transform hover:rotate-90"
        >
          <X className="w-7 h-7 stroke-[2.8]" />
        </button>
      </div>

      <nav className="my-6 flex flex-col items-start gap-2 sm:gap-3 max-w-2xl" aria-label="Full screen menu">
        {MENU_ITEMS.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelect(item.key);
                onClose();
              }}
              className="group flex items-center gap-4 text-left transition-transform hover:translate-x-2"
            >
              <span
                className={`w-3.5 h-3.5 rounded-full shrink-0 transition-colors ${
                  active ? 'bg-[#D2F27D] ring-4 ring-[#D2F27D]/30' : 'bg-[#F8CA48]/25 group-hover:bg-[#F8CA48]'
                }`}
              />
              <div>
                <div
                  className={`font-poster text-4xl sm:text-5xl md:text-6xl leading-[0.98] transition-colors ${
                    active ? 'text-[#FFF8E7]' : 'text-[#F8CA48] group-hover:text-[#FFF8E7]'
                  }`}
                >
                  {item.label}
                </div>
                <div className="text-xs font-medium text-[#FDE9B6]/75 mt-0.5">{item.sub}</div>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#F8CA48]/25">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAuth();
            }}
            className="px-6 py-2.5 bg-[#7B141A] hover:bg-[#9E1F27] border-2 border-[#F8CA48] text-[#F8CA48] font-poster text-lg tracking-wider mood-ticket-clip"
          >
            {isSignedIn ? 'ACCOUNT & AUDIT LOG' : 'REGISTER / SIGN IN'}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onReplayIntro();
            }}
            className="px-5 py-2.5 rounded-full bg-[#27186A] border border-[#F8CA48]/50 text-xs font-bold text-[#FDE9B6] hover:border-[#F8CA48]"
          >
            ↺ Replay 3D Street Walk-In
          </button>
        </div>
        <div className="text-xs font-medium text-[#CBA7F5]">
          SymbioGrid · Industrial Symbiosis Platform
        </div>
      </div>
    </div>
  );
}
