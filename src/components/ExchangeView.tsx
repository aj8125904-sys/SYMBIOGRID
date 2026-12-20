import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { formatInrLakhs } from '../lib/emissions';
import { buildListingsCsv, scoreListingMatch } from '../lib/symbiosisEngine';
import type { ClusterZone, ExchangeContract, StreamCategory, SymbiosisListing, UserProfile } from '../lib/types';
import { ResilientImage } from './ResilientImage';

const CATEGORIES: Array<'All' | StreamCategory> = [
  'All',
  'Waste Heat',
  'Fly Ash & Slag',
  'Treated ZLD Water',
  'Spent Steam',
  'Biomass Residue',
];

const CLUSTERS: ClusterZone[] = [
  'Pune-Chakan Auto Hub',
  'Ankleshwar GIDC',
  'Jamshedpur Steel Belt',
  'Sriperumbudur Corridor',
  'Ludhiana Textile Park',
];

const PASTEL_FRAMES = [
  'from-[#D2F27D] via-[#E5F9A8] to-[#BCE75C]',
  'from-[#F6B6A5] via-[#FAD0C4] to-[#F29C88]',
  'from-[#CBA7F5] via-[#E0C8FC] to-[#B68CEE]',
  'from-[#FCE17A] via-[#FDE9A6] to-[#F8CA48]',
];

interface ExchangeViewProps {
  listings: SymbiosisListing[];
  contracts: ExchangeContract[];
  initialCategory?: 'All' | StreamCategory;
  user: UserProfile | null;
  onRefresh: () => Promise<void>;
}

export function ExchangeView({
  listings,
  contracts,
  initialCategory = 'All',
  user,
  onRefresh,
}: ExchangeViewProps) {
  const [category, setCategory] = useState<'All' | StreamCategory>(initialCategory);
  const [targetCluster, setTargetCluster] = useState<ClusterZone | 'All'>('All');
  const [sortByMatch, setSortByMatch] = useState(true);
  const [search, setSearch] = useState('');
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [matchTarget, setMatchTarget] = useState<SymbiosisListing | null>(null);
  const [buyerPlant, setBuyerPlant] = useState(user?.plantName || '');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [advisorNote, setAdvisorNote] = useState<{
    headline: string;
    recommendation: string;
    horizon2031Note: string;
  } | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newProducer, setNewProducer] = useState(user?.plantName || '');
  const [newCluster, setNewCluster] = useState<ClusterZone>(user?.cluster || 'Pune-Chakan Auto Hub');
  const [newCategory, setNewCategory] = useState<StreamCategory>('Waste Heat');
  const [newQty, setNewQty] = useState('2.8');
  const [newUnit, setNewUnit] = useState('MWth');
  const [newTemp, setNewTemp] = useState('240');
  const [newPrice, setNewPrice] = useState('1650');
  const [newDist, setNewDist] = useState('1.8');
  const [newTech, setNewTech] = useState('Thermax Waste Heat Recovery Boiler (WHRB)');

  const scoredListings = useMemo(() => {
    const list = listings
      .filter((item) => {
        if (category !== 'All' && item.category !== category) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return `${item.title} ${item.producerPlant} ${item.cluster} ${item.recommendedTech}`
            .toLowerCase()
            .includes(q);
        }
        return true;
      })
      .map((item) => ({
        item,
        score: scoreListingMatch(item, targetCluster, 220),
      }));
    if (sortByMatch) {
      list.sort((a, b) => b.score.totalScore - a.score.totalScore);
    }
    return list;
  }, [listings, category, search, targetCluster, sortByMatch]);

  const countsByCat = useMemo(() => {
    const m: Record<string, number> = { All: listings.length };
    listings.forEach((l) => {
      m[l.category] = (m[l.category] || 0) + 1;
    });
    return m;
  }, [listings]);

  const spotlightList = scoredListings.slice(0, 4);
  const safeIdx = spotlightList.length > 0 ? spotlightIdx % spotlightList.length : 0;

  const handleExportCsv = () => {
    const csv = buildListingsCsv(scoredListings.map((s) => s.item));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'symbiogrid-exchange-streams.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunAdvisor = async () => {
    try {
      const resp = await fetch('/api/ai/match-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetCluster: targetCluster === 'All' ? 'Pune-Chakan Auto Hub' : targetCluster,
          preferredTempC: 240,
        }),
      });
      if (resp.ok) {
        setAdvisorNote(await resp.json());
      }
    } catch {
      // Quiet fallback
    }
  };

  const handleCreateListing = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          producerPlant: newProducer,
          cluster: newCluster,
          category: newCategory,
          quantityNumeric: Number(newQty),
          unit: newUnit,
          temperatureC:
            newCategory === 'Waste Heat' || newCategory === 'Spent Steam' ? Number(newTemp) : undefined,
          priceInrPerUnit: Number(newPrice),
          distanceKm: Number(newDist),
          recommendedTech: newTech,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Failed to publish stream listing.');
        return;
      }
      setShowAddModal(false);
      setNewTitle('');
      setFeedback(
        `Published "${data.listing.title}" with ${data.listing.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr potential.`
      );
      await onRefresh();
    } catch {
      setError('Network error saving listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitiateMatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!matchTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = localStorage.getItem('symbio_token');
      const resp = await fetch('/api/contracts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          listingId: matchTarget.id,
          buyerPlant,
          initiatedBy: user?.name || 'Guest Plant Engineer',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not initiate exchange contract.');
        return;
      }
      setFeedback(
        `Matched "${matchTarget.title}" -> ${buyerPlant}. SHA-256 carbon credit ${data.credit?.serialCode || ''} minted!`
      );
      setMatchTarget(null);
      await onRefresh();
    } catch {
      setError('Network error creating contract.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-9">
      {/* Header matching Mood Indigo EVENTS / STREAMS */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b-2 border-[#F8CA48]/30">
        <div>
          <div className="text-xs font-extrabold tracking-widest text-[#CBA7F5] mb-1">
            CIRCULARITY EXCHANGE · LIVE CLUSTERS
          </div>
          <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
            SYMBIOSIS STREAMS
          </h2>
          <p className="mt-2 text-sm text-[#FDE9B6] max-w-2xl">
            Browse waste-heat, slag, ZLD permeate, and biomass streams with live 0–100 auto-match scoring and instant SHA-256 carbon credit minting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunAdvisor}
            className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-full bg-[#27186A] border-2 border-[#F8CA48]/50 text-[#F8CA48] hover:border-[#F8CA48] whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Match Advisor
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-full bg-[#27186A] border-2 border-[#CBA7F5]/40 text-[#FFF8E7] hover:border-[#F8CA48] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] whitespace-nowrap mood-comic-card"
          >
            <Plus className="w-4 h-4" />
            Publish Stream
          </button>
        </div>
      </div>

      {/* Category Tabs with Live Counts (Mood Indigo Style) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setSpotlightIdx(0);
              }}
              className={`px-4 py-2 text-xs font-extrabold rounded-full border-2 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                  : 'bg-[#27186A] text-[#FDE9B6] border-[#F8CA48]/30 hover:border-[#F8CA48]'
              }`}
            >
              {cat} <span className="opacity-70 font-mono">({countsByCat[cat] || 0})</span>
            </button>
          );
        })}
      </div>

      {/* Center-Focused Mood Indigo Pastel Gradient Spotlight Carousel */}
      {spotlightList.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-poster text-2xl text-[#FFF8E7] tracking-wide">
              SPOTLIGHT MATCHES
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous spotlight stream"
                onClick={() => setSpotlightIdx((i) => (i - 1 + spotlightList.length) % spotlightList.length)}
                className="w-9 h-9 rounded-full bg-[#27186A] border-2 border-[#F8CA48]/60 text-[#F8CA48] flex items-center justify-center hover:bg-[#F8CA48] hover:text-[#120B38]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next spotlight stream"
                onClick={() => setSpotlightIdx((i) => (i + 1) % spotlightList.length)}
                className="w-9 h-9 rounded-full bg-[#27186A] border-2 border-[#F8CA48]/60 text-[#F8CA48] flex items-center justify-center hover:bg-[#F8CA48] hover:text-[#120B38]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {spotlightList.map(({ item, score }, idx) => {
              const grad = PASTEL_FRAMES[idx % PASTEL_FRAMES.length];
              const isFocus = idx === safeIdx;
              return (
                <article
                  key={item.id}
                  onClick={() => setSpotlightIdx(idx)}
                  className={`cursor-pointer rounded-3xl bg-gradient-to-br ${grad} p-4 border-4 border-[#120B38] text-[#120B38] flex flex-col justify-between gap-3 transition-transform mood-comic-card ${
                    isFocus ? 'scale-[1.03] ring-4 ring-[#F8CA48]' : 'opacity-95 hover:-translate-y-1'
                  }`}
                >
                  <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border-2 border-[#120B38] bg-[#120B38]">
                    <ResilientImage src={item.imagePath} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#120B38]/75">
                      <span>{item.category}</span>
                      <span className="font-mono text-[#7B141A]">{score.totalScore}/100</span>
                    </div>
                    <h4 className="font-poster text-xl leading-tight mt-1">{item.title}</h4>
                    <div className="text-xs font-bold text-[#120B38]/80 mt-0.5">{item.cluster}</div>
                  </div>
                  <div className="pt-2.5 border-t-2 border-[#120B38]/20 flex items-center justify-between text-xs font-mono font-bold tabular-nums">
                    <span className="text-[#14532D]">{item.annualCo2SavedTonnes.toLocaleString('en-IN')} t/yr</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMatchTarget(item);
                        setBuyerPlant(user?.plantName || '');
                        setError(null);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#120B38] text-[#F8CA48] text-[11px] font-sans font-extrabold hover:bg-[#7B141A]"
                    >
                      Match →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination Dots */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {spotlightList.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Spotlight slide ${i + 1}`}
                onClick={() => setSpotlightIdx(i)}
                className={`h-2.5 rounded-full transition-all ${
                  i === safeIdx ? 'w-8 bg-[#F8CA48]' : 'w-2.5 bg-[#F8CA48]/35 hover:bg-[#F8CA48]/70'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {advisorNote && (
        <div className="rounded-2xl bg-[#120B38] border-2 border-[#F8CA48] p-5 flex items-start justify-between gap-4 mood-comic-card">
          <div className="space-y-1 text-xs">
            <div className="font-extrabold text-[#F8CA48]">{advisorNote.headline}</div>
            <p className="text-[#FFF8E7] leading-relaxed">{advisorNote.recommendation}</p>
            <p className="text-[#CBA7F5]">{advisorNote.horizon2031Note}</p>
          </div>
          <button
            type="button"
            onClick={() => setAdvisorNote(null)}
            aria-label="Dismiss AI advisor"
            className="text-[#FDE9B6] hover:text-[#F8CA48] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#D2F27D] border-2 border-[#120B38] px-4 py-3 text-sm font-bold text-[#120B38] mood-comic-card">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#14532D] shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-[#120B38]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Match Cluster Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Target cluster for match scoring"
            value={targetCluster}
            onChange={(e) => setTargetCluster(e.target.value as ClusterZone | 'All')}
            className="rounded-full bg-[#120B38] border-2 border-[#F8CA48]/40 px-3.5 py-2 text-xs font-bold text-[#FFF8E7] focus:border-[#F8CA48] focus:outline-none"
          >
            <option value="All">All Clusters</option>
            {CLUSTERS.map((c) => (
              <option key={c} value={c}>
                Score for: {c.split(' ')[0]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortByMatch((v) => !v)}
            className={`px-3.5 py-2 text-xs font-bold rounded-full border-2 whitespace-nowrap transition-colors ${
              sortByMatch
                ? 'bg-[#D2F27D] border-[#120B38] text-[#120B38]'
                : 'bg-[#27186A] border-[#F8CA48]/30 text-[#FDE9B6]'
            }`}
          >
            {sortByMatch ? 'Sorted by Match Score' : 'Sort by Match'}
          </button>
        </div>

        <label className="relative flex items-center w-full sm:w-64">
          <Search className="w-4 h-4 text-[#F8CA48] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search stream or plant..."
            className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full bg-[#120B38] border-2 border-[#F8CA48]/40 text-[#FFF8E7] placeholder:text-[#FDE9B6]/50 focus:border-[#F8CA48] focus:outline-none"
          />
        </label>
      </div>

      {/* Full Listings 2/3-Col Grid */}
      {scoredListings.length === 0 ? (
        <div className="rounded-2xl bg-[#27186A] border-2 border-[#F8CA48]/40 p-10 text-center">
          <p className="text-sm text-[#FDE9B6]">No waste streams match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSearch('');
              setTargetCluster('All');
            }}
            className="mt-4 px-5 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {scoredListings.map(({ item, score }) => (
            <article
              key={item.id}
              className="group flex flex-col rounded-2xl bg-[#27186A] border-2 border-[#F8CA48]/45 overflow-hidden hover:border-[#F8CA48] transition-all hover:-translate-y-0.5 mood-comic-card"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#120B38]">
                <ResilientImage
                  src={item.imagePath}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#CBA7F5] font-bold truncate">
                    {item.category} · {item.cluster}
                  </span>
                  <span className="font-mono font-extrabold text-[#D2F27D] tabular-nums whitespace-nowrap shrink-0">
                    {score.totalScore}/100
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-[#FFF8E7] leading-snug">{item.title}</h3>
                <p className="mt-1 text-xs text-[#FDE9B6]/85">{item.producerPlant}</p>

                <dl className="mt-4 pt-3 border-t border-[#F8CA48]/20 grid grid-cols-2 gap-y-2 text-xs tabular-nums">
                  <div>
                    <dt className="text-[#FDE9B6]/65">Supply</dt>
                    <dd className="text-[#FFF8E7] font-mono mt-0.5">{item.quantityDisplay}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[#FDE9B6]/65">Avoided CO₂e</dt>
                    <dd className="text-[#D2F27D] font-mono font-bold mt-0.5">
                      {item.annualCo2SavedTonnes.toLocaleString('en-IN')} t/yr
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#FDE9B6]/65">Value Saved</dt>
                    <dd className="text-[#F8CA48] font-mono font-bold mt-0.5">
                      {formatInrLakhs(item.annualCostSavingLakhs)}/yr
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[#FDE9B6]/65">Distance / Payback</dt>
                    <dd className="text-[#FFF8E7] font-mono mt-0.5">
                      {item.distanceKm} km · {item.paybackMonths} mo
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-xs text-[#FDE9B6]/75 leading-relaxed">{item.recommendedTech}</p>

                <div className="mt-auto pt-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#FDE9B6]">
                    {item.status === 'Available'
                      ? 'Available'
                      : item.status === 'Matched'
                        ? 'Contract Matched'
                        : 'Active Transfer'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMatchTarget(item);
                      setBuyerPlant(user?.plantName || '');
                      setError(null);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] transition-colors whitespace-nowrap"
                  >
                    Initiate Match
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Active Contracts Table */}
      <div className="pt-4">
        <h3 className="font-poster text-2xl text-[#F8CA48] mb-3">ACTIVE SYMBIOSIS CONTRACTS</h3>
        <div className="overflow-x-auto rounded-2xl border-2 border-[#F8CA48]/50 bg-[#120B38] mood-comic-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#F8CA48]/25 bg-[#27186A] text-[#F8CA48]">
              <tr>
                <th className="py-3 px-4 font-bold">Stream</th>
                <th className="py-3 px-4 font-bold">Seller</th>
                <th className="py-3 px-4 font-bold">Buyer</th>
                <th className="py-3 px-4 font-bold text-right">Annual CO₂e</th>
                <th className="py-3 px-4 font-bold text-right">Annual Value</th>
                <th className="py-3 px-4 font-bold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F8CA48]/12 text-[#FDE9B6]">
              {contracts.map((c) => (
                <tr key={c.id} className="hover:bg-[#27186A]/45">
                  <td className="py-3 px-4 font-bold text-[#FFF8E7]">{c.listingTitle}</td>
                  <td className="py-3 px-4">{c.sellerPlant}</td>
                  <td className="py-3 px-4">{c.buyerPlant}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#D2F27D] tabular-nums">
                    {c.annualCo2SavedTonnes.toLocaleString('en-IN')} t
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#F8CA48] tabular-nums">
                    {formatInrLakhs(c.annualValueLakhs)}
                  </td>
                  <td className="py-3 px-4 text-right text-[#CBA7F5] font-semibold">{c.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New Listing Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-listing-title"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#1A104F] border-3 border-[#F8CA48] p-6 text-[#FFF8E7] mood-comic-card">
            <div className="flex items-center justify-between mb-4">
              <h3 id="add-listing-title" className="font-poster text-2xl text-[#F8CA48]">
                PUBLISH NEW WASTE STREAM
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close publish listing dialog"
                className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="mb-4 rounded-lg bg-[#7B141A] border border-[#F8CA48]/50 px-3 py-2 text-xs text-[#FDE9B6]">
                {error}
              </div>
            )}
            <form onSubmit={handleCreateListing} className="space-y-4">
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Stream Title
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Furnace Flue Gas Recovery (310 °C)"
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Producer Plant
                  <input
                    required
                    value={newProducer}
                    onChange={(e) => setNewProducer(e.target.value)}
                    placeholder="Plant Name"
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                  />
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Cluster
                  <select
                    value={newCluster}
                    onChange={(e) => setNewCluster(e.target.value as ClusterZone)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                  >
                    {CLUSTERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Category
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as StreamCategory)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Quantity
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm font-mono text-[#FFF8E7]"
                  />
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Unit
                  <input
                    required
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Temp (°C)
                  <input
                    type="number"
                    value={newTemp}
                    onChange={(e) => setNewTemp(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm font-mono text-[#FFF8E7]"
                  />
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Price (₹/unit)
                  <input
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm font-mono text-[#FFF8E7]"
                  />
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Distance (km)
                  <input
                    type="number"
                    step="0.1"
                    value={newDist}
                    onChange={(e) => setNewDist(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm font-mono text-[#FFF8E7]"
                  />
                </label>
              </div>
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Recommended Recovery Tech
                <input
                  value={newTech}
                  onChange={(e) => setNewTech(e.target.value)}
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold rounded-full bg-[#27186A] text-[#FDE9B6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Match Contract Modal */}
      {matchTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#1A104F] border-3 border-[#F8CA48] p-6 text-[#FFF8E7] mood-comic-card">
            <div className="flex items-center justify-between mb-3">
              <h3 id="match-modal-title" className="font-poster text-2xl text-[#F8CA48]">
                INITIATE EXCHANGE MATCH
              </h3>
              <button
                type="button"
                onClick={() => setMatchTarget(null)}
                aria-label="Close match dialog"
                className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#FDE9B6] mb-4">
              {matchTarget.title} · {matchTarget.producerPlant} ·{' '}
              <span className="text-[#D2F27D] font-mono font-bold">
                {matchTarget.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr
              </span>
            </p>
            {error && (
              <div className="mb-3 rounded-lg bg-[#7B141A] border border-[#F8CA48]/50 px-3 py-2 text-xs text-[#FDE9B6]">
                {error}
              </div>
            )}
            <form onSubmit={handleInitiateMatch} className="space-y-4">
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Receiving / Buyer Plant Name
                <input
                  required
                  value={buyerPlant}
                  onChange={(e) => setBuyerPlant(e.target.value)}
                  placeholder="e.g. Sahyadri Cold Storage Unit 2"
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                />
              </label>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMatchTarget(null)}
                  className="px-4 py-2 text-xs font-bold rounded-full bg-[#27186A] text-[#FDE9B6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Confirm Match & Mint Credit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
