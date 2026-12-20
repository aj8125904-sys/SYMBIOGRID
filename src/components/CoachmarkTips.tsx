import { ArrowUpRight, X } from 'lucide-react';

interface CoachmarkTipsProps {
  tipIndex: number | null;
  onNext: () => void;
  onSkip: () => void;
}

const TIPS = [
  {
    step: 'TIP 1 / 3',
    title: 'Open the Full Navigation Menu',
    body: 'Tap the Menu button at top-left to jump across LIVE OPS schedules, STREAMS exchange, SOLUTIONS architecture, 3D Plant Twin, Optimizer, Edge Kit, and SHA-256 Carbon Ledger.',
  },
  {
    step: 'TIP 2 / 3',
    title: 'Encrypted OTP & Google Sign-In',
    body: 'Click REGISTER at top-right to authenticate via native WhatsApp/SMS OTP (never previewed in-app, stored with scrypt + AES-256-GCM) or instant Google Sign-In via Firebase.',
  },
  {
    step: 'TIP 3 / 3',
    title: 'Ask SYMBIO Operations Guide',
    body: 'Use the floating ASK SYMBIO button in the bottom-right corner for instant answers on industrial capabilities, CEA v22.0 math (0.675 kg CO₂/kWh), and the ₹29,000 ESP32-S3 retrofit kit.',
  },
];

export function CoachmarkTips({ tipIndex, onNext, onSkip }: CoachmarkTipsProps) {
  if (tipIndex === null || tipIndex < 0 || tipIndex >= TIPS.length) return null;
  const tip = TIPS[tipIndex];
  const isLast = tipIndex === TIPS.length - 1;

  return (
    <div
      role="dialog"
      aria-label={`Guided tip ${tipIndex + 1} of 3`}
      className="fixed top-20 left-4 sm:left-8 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-[#120B38] border-2 border-[#F8CA48] p-5 text-[#FFF8E7] mood-comic-card"
    >
      {/* Pointer arrow pointing up toward main navigation */}
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-widest text-[#F8CA48]">
          <ArrowUpRight className="w-4 h-4" />
          {tip.step}
        </span>
        <button
          type="button"
          onClick={onSkip}
          aria-label="Close tips"
          className="text-[#FDE9B6]/80 hover:text-[#F8CA48]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <h3 className="text-base font-extrabold text-[#FFF8E7]">{tip.title}</h3>
      <p className="mt-1.5 text-xs text-[#FDE9B6] leading-relaxed">{tip.body}</p>
      <div className="mt-4 pt-3 border-t border-[#F8CA48]/25 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onSkip}
          className="text-xs font-bold text-[#FDE9B6]/80 hover:text-[#FFF8E7]"
        >
          Skip
        </button>
        <div className="flex items-center gap-1.5">
          {TIPS.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${
                i === tipIndex ? 'w-6 bg-[#F8CA48]' : 'w-2 bg-[#F8CA48]/25'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={isLast ? onSkip : onNext}
          className="px-4 py-1.5 rounded-full bg-[#F8CA48] text-[#120B38] text-xs font-extrabold hover:bg-[#FFD966]"
        >
          {isLast ? 'Got it!' : 'Next →'}
        </button>
      </div>
    </div>
  );
}
