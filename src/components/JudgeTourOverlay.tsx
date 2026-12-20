import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { AppRouteKey } from './MoodMenuOverlay';

export interface TourStep {
  tab: AppRouteKey;
  title: string;
  body: string;
}

export const JUDGE_TOUR_STEPS: TourStep[] = [
  {
    tab: 'overview',
    title: '1/7 · SymbioGrid Overview',
    body: 'Central industrial symbiosis command center turning India’s 83 Mtoe/yr waste-heat potential into contracted cross-plant steam, water, and by-product exchanges.',
  },
  {
    tab: 'themes',
    title: '2/7 · Industrial Capabilities Hub',
    body: 'Review module architecture covering OT Security, Energy Security, Decarbonisation, Circular Resource Exchange, AI Retrofit Forecasting, and Compliance Standards.',
  },
  {
    tab: 'twin',
    title: '3/7 · 3D Plant Digital Twin',
    body: 'Toggle thermal heatmap bands, run the automated corridor flythrough, and inspect live sub-components inside every manufacturing node.',
  },
  {
    tab: 'exchange',
    title: '4/7 · Resource Streams & Exchange',
    body: 'Filter industrial streams with 0–100 auto-match scoring by distance, temperature, payback & CO₂e. Executing a match automatically mints a SHA-256 carbon credit.',
  },
  {
    tab: 'optimizer',
    title: '5/7 · ROI Curves, Sankey & BRSR PDF',
    body: 'Adjust thermal load & recovery efficiency to update 10-year break-even curves, cluster Sankey flows, AI retrofit recommendations, and print-ready BRSR reports.',
  },
  {
    tab: 'ledger',
    title: '6/7 · Carbon Ledger & ESP32-S3 Sensors',
    body: 'Verify the SHA-256 hash chain, retire carbon certificates under BRSR Core Principle 6, or test anomaly alerts on the read-only Modbus sensor stream.',
  },
  {
    tab: 'blueprint',
    title: '7/7 · Edge Hardware & Rollout',
    body: 'Configure plant node counts for the ₹29,000 ESP32-S3 retrofit kit, inspect the 90-day commissioning timeline, and submit a site audit inquiry.',
  },
];

interface JudgeTourOverlayProps {
  stepIndex: number;
  onStepChange: (nextIdx: number) => void;
  onClose: () => void;
}

export function JudgeTourOverlay({ stepIndex, onStepChange, onClose }: JudgeTourOverlayProps) {
  const step = JUDGE_TOUR_STEPS[stepIndex];
  if (!step) return null;

  return (
    <div
      role="region"
      aria-label="Interactive Product Guide"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-96 z-50 rounded-2xl bg-[#120B38] border-3 border-[#F8CA48] p-4 text-[#FFF8E7] mood-comic-card print:hidden"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="font-poster text-base tracking-wide text-[#F8CA48]">{step.title}</div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product guide"
          className="text-[#FDE9B6]/80 hover:text-[#F8CA48]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="mt-1.5 text-xs text-[#FDE9B6] leading-relaxed">{step.body}</p>
      <div className="mt-3 pt-2.5 border-t border-[#F8CA48]/25 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => onStepChange(stepIndex - 1)}
          className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-[#27186A] text-[#FFF8E7] disabled:opacity-40"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <div className="flex gap-1">
          {JUDGE_TOUR_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === stepIndex ? 'w-4 bg-[#F8CA48]' : 'w-1.5 bg-[#F8CA48]/25'
              }`}
            />
          ))}
        </div>
        {stepIndex < JUDGE_TOUR_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => onStepChange(stepIndex + 1)}
            className="flex items-center gap-1 px-3 py-1 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38]"
          >
            Next
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 text-xs font-extrabold rounded-full bg-[#D2F27D] text-[#120B38]"
          >
            Finish
          </button>
        )}
      </div>
    </div>
  );
}
