import { useEffect, useState } from 'react';

interface ThermalLoaderProps {
  onComplete: () => void;
}

/**
 * Molten thermal vessel preloader on deep royal indigo (#1A104F) with percentage counter.
 */
export function ThermalLoader({ onComplete }: ThermalLoaderProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 2200;
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - start;
      const eased = Math.min(1, elapsed / duration);
      const pct = Math.min(100, Math.round(eased * 100));
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(step);
      } else {
        window.setTimeout(onComplete, 260);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  const fillHeight = Math.round((progress / 100) * 116);
  const fillY = 172 - fillHeight;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center mood-mandala-bg text-[#FFF8E7] px-6"
      role="status"
      aria-label="Loading SymbioGrid 3D corridor"
    >
      {/* Subtle rotating golden mandala crest behind vessel */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-20">
        <svg viewBox="0 0 400 400" className="w-[460px] h-[460px] animate-mandala" fill="none" aria-hidden="true">
          <circle cx="200" cy="200" r="185" stroke="#F8CA48" strokeWidth="1.5" strokeDasharray="10 10" />
          <circle cx="200" cy="200" r="142" stroke="#CBA7F5" strokeWidth="1.2" />
          <path d="M200 18 L230 170 L382 200 L230 230 L200 382 L170 230 L18 200 L170 170 Z" stroke="#F8CA48" strokeWidth="1.5" />
          <path d="M71 71 L180 180 M329 71 L220 180 M329 329 L220 220 M71 329 L180 220" stroke="#FDE9B6" strokeWidth="1" />
        </svg>
      </div>

      <div className="relative flex flex-col items-center">
        <div className="font-poster text-xl md:text-2xl tracking-[0.14em] text-[#F8CA48] mb-2">
          SYMBIOGRID
        </div>

        <svg
          width="172"
          height="220"
          viewBox="0 0 172 220"
          fill="none"
          aria-hidden="true"
          className="mb-3"
        >
          <defs>
            <clipPath id="mood-vessel-clip">
              <path d="M44 50 H128 L114 174 H58 Z" />
            </clipPath>
            <linearGradient id="mood-amber-liquid" x1="86" y1="45" x2="86" y2="178" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE17D" />
              <stop offset="48%" stopColor="#F8CA48" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>

          {/* Warm ambient glow */}
          <ellipse cx="86" cy="126" rx="64" ry="52" fill="#F8CA48" fillOpacity="0.16" />

          {/* Wavy pouring amber stream from top */}
          <path
            d="M86 0 C93 26 79 44 86 70 C93 96 79 124 86 168"
            stroke="#F8CA48"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="18 7"
            style={{ animation: 'pourStream 0.45s linear infinite' }}
          />
          <path
            d="M86 0 C90 26 82 44 86 70 C90 96 82 124 86 168"
            stroke="#FFF8E7"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.7"
            strokeDasharray="14 11"
            style={{ animation: 'pourStream 0.36s linear infinite' }}
          />

          {/* Rising golden molten heat fill */}
          <g clipPath="url(#mood-vessel-clip)">
            <rect
              x="36"
              y={fillY}
              width="100"
              height={fillHeight + 20}
              fill="url(#mood-amber-liquid)"
            />
            <path
              d={`M40 ${fillY} Q62 ${fillY - 6} 86 ${fillY} T132 ${fillY}`}
              stroke="#FFF8E7"
              strokeWidth="3.5"
              fill="none"
            />
          </g>

          {/* Ornate industrial glass vessel silhouette */}
          <path
            d="M44 50 H128 L114 174 H58 Z"
            stroke="#FFF8E7"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M54 64 L64 158" stroke="#FFF8E7" strokeWidth="2.5" strokeOpacity="0.35" strokeLinecap="round" />
          <line x1="60" y1="186" x2="112" y2="186" stroke="#F8CA48" strokeWidth="4" strokeLinecap="round" />
        </svg>

        <div className="font-poster text-5xl md:text-6xl text-[#F8CA48] tabular-nums leading-none drop-shadow-[0_4px_0_#120B38]">
          {progress}%
        </div>
        <p className="mt-2.5 text-sm font-medium text-[#FDE9B6]">
          Initializing Industrial Symbiosis Corridor...
        </p>

        <button
          type="button"
          onClick={onComplete}
          className="mt-6 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#120B38] bg-[#F8CA48] hover:bg-[#FFD966] rounded-full mood-ticket-shadow transition-transform active:translate-y-0.5"
        >
          Skip Intro →
        </button>
      </div>
    </div>
  );
}
