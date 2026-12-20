import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Search, X } from 'lucide-react';
import type { GlobalSearchGroup, GlobalSearchResponse, SearchTargetTab } from '../lib/knowledgeBase';

const QUICK_CHIPS = [
  'Pune',
  'Jamshedpur',
  'Ankleshwar',
  'Ludhiana',
  'Sriperumbudur',
  'Visakhapatnam',
  'Ahmedabad',
  'WHRB',
  'ZLD',
  'ESP32',
  'OTP',
  'CEA',
];

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: SearchTargetTab) => void;
}

export function GlobalSearchModal({ isOpen, onClose, onNavigate }: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groups, setGroups] = useState<GlobalSearchGroup[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!resp.ok) {
          setError('Search index temporarily unavailable. Please retry.');
          return;
        }
        const data = (await resp.json()) as GlobalSearchResponse;
        setGroups(data.groups || []);
        setTotalHits(data.totalHits || 0);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Network error searching platform records.');
        }
      } finally {
        setLoading(false);
      }
    }, query.trim() ? 140 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#09051F]/80 backdrop-blur-sm p-4 pt-14 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Global platform search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-3xl bg-[#120B38] border-4 border-[#F8CA48] text-[#FFF8E7] overflow-hidden mood-comic-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar */}
        <div className="p-4 sm:p-5 border-b-2 border-[#F8CA48]/35 bg-[#1A104F] space-y-3">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 flex items-center">
              {loading ? (
                <Loader2 className="w-5 h-5 text-[#F8CA48] absolute left-4 animate-spin pointer-events-none" />
              ) : (
                <Search className="w-5 h-5 text-[#F8CA48] absolute left-4 pointer-events-none" />
              )}
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search hubs, streams, contracts, carbon credits, BOM, FAQs..."
                aria-label="Search SymbioGrid"
                className="w-full pl-12 pr-4 py-3 rounded-2xl bg-[#120B38] border-2 border-[#F8CA48]/60 text-sm sm:text-base font-medium text-[#FFF8E7] placeholder:text-[#FDE9B6]/50 focus:border-[#F8CA48] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close global search"
              className="w-10 h-10 rounded-full bg-[#27186A] border-2 border-[#F8CA48]/60 text-[#F8CA48] flex items-center justify-center hover:bg-[#F8CA48] hover:text-[#120B38] shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {QUICK_CHIPS.map((chip) => {
              const active = query.trim().toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQuery(active ? '' : chip)}
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                      : 'bg-[#27186A] text-[#FDE9B6] border-[#F8CA48]/30 hover:border-[#F8CA48]'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {error && (
            <div className="rounded-xl bg-[#7B141A] border border-[#F8CA48] px-4 py-3 text-xs font-bold text-[#FFF8E7]">
              {error}
            </div>
          )}

          {!loading && !error && groups.length === 0 && (
            <div className="py-10 text-center space-y-2">
              <p className="font-poster text-2xl text-[#F8CA48]">NO MATCHES FOR &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-[#FDE9B6]/80">
                Try searching an industrial hub (Pune, Jamshedpur, Visakhapatnam, Ahmedabad), technology (WHRB, ZLD, ESP32), or standard (CEA, BRSR, OTP).
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-2 px-4 py-2 rounded-full bg-[#F8CA48] text-[#120B38] text-xs font-extrabold"
              >
                Show All Categories
              </button>
            </div>
          )}

          {groups.map((group) => (
            <div key={group.key} className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-widest text-[#CBA7F5]">
                <span>{group.label}</span>
                <span className="font-mono text-[#F8CA48]">{group.items.length}</span>
              </div>
              <div className="space-y-2">
                {group.items.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      onNavigate(hit.tab);
                      onClose();
                    }}
                    className="w-full text-left rounded-xl bg-[#1A104F] hover:bg-[#27186A] border-2 border-[#F8CA48]/25 hover:border-[#F8CA48] px-4 py-3 transition-colors flex items-start justify-between gap-3 group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#FFF8E7] group-hover:text-[#F8CA48] truncate">
                          {hit.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#120B38] border border-[#F8CA48]/40 text-[10px] font-extrabold uppercase text-[#D2F27D] shrink-0">
                          {hit.badge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#FDE9B6]/80 line-clamp-2">{hit.subtitle}</p>
                      <div className="mt-1 text-[11px] font-mono text-[#CBA7F5]">{hit.meta}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#F8CA48] shrink-0 mt-1 opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer Hint */}
        <div className="px-5 py-3 border-t border-[#F8CA48]/25 bg-[#1A104F] flex items-center justify-between text-[11px] font-bold text-[#FDE9B6]/75">
          <span>
            {query.trim()
              ? `${totalHits} result${totalHits === 1 ? '' : 's'} across ${groups.length} section${groups.length === 1 ? '' : 's'}`
              : 'Showing quick highlights across 7 hubs & live platform records'}
          </span>
          <span className="hidden sm:inline font-mono text-[#F8CA48]">ESC to close</span>
        </div>
      </div>
    </div>
  );
}
