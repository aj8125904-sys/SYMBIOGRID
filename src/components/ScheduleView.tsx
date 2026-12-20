import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUpRight, Calendar, Check, Copy, Grid, List, MapPin, Plus, X } from 'lucide-react';
import type { ClusterZone, ScheduleEvent } from '../lib/types';

const DAYS: Array<ScheduleEvent['day']> = ['Dec 21', 'Dec 22', 'Dec 23', 'Dec 24'];
const CATEGORIES: Array<'All' | ScheduleEvent['category']> = [
  'All',
  'Thermal Flow',
  'ZLD Transfer',
  'CEA Audit',
  'Maintenance',
];
const CLUSTERS: ClusterZone[] = [
  'Pune-Chakan Auto Hub',
  'Ankleshwar GIDC',
  'Jamshedpur Steel Belt',
  'Sriperumbudur Corridor',
  'Ludhiana Textile Park',
];

const HOURS = Array.from({ length: 18 }, (_, i) => i + 7); // 7am -> 12am (24)

function parseStartHour(timeRange: string): number {
  const m = timeRange.match(/(\d{1,2}):(\d{2})/);
  if (!m) return 10;
  const h = Number(m[1]);
  return Math.max(7, Math.min(23, h));
}

function formatHourLabel(h: number): string {
  if (h === 24) return '12am';
  if (h === 12) return '12pm';
  return h > 12 ? `${h - 12}pm` : `${h}am`;
}

const CAT_CARD_COLOR: Record<ScheduleEvent['category'], string> = {
  'Thermal Flow': 'bg-[#FCE17A] text-[#120B38]',
  'ZLD Transfer': 'bg-[#D2F27D] text-[#120B38]',
  'CEA Audit': 'bg-[#CBA7F5] text-[#120B38]',
  Maintenance: 'bg-[#F6B6A5] text-[#120B38]',
};

interface ScheduleViewProps {
  events: ScheduleEvent[];
  onRefresh: () => Promise<void>;
}

export function ScheduleView({ events, onRefresh }: ScheduleViewProps) {
  const [selectedDay, setSelectedDay] = useState<'All' | ScheduleEvent['day']>('Dec 21');
  const [selectedCat, setSelectedCat] = useState<'All' | ScheduleEvent['category']>('All');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [day, setDay] = useState<ScheduleEvent['day']>('Dec 21');
  const [timeRange, setTimeRange] = useState('14:00 – 15:30 IST');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ScheduleEvent['category']>('Thermal Flow');
  const [location, setLocation] = useState('');
  const [cluster, setCluster] = useState<ClusterZone>('Pune-Chakan Auto Hub');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      events.filter((ev) => {
        if (selectedDay !== 'All' && ev.day !== selectedDay) return false;
        if (selectedCat !== 'All' && ev.category !== selectedCat) return false;
        return true;
      }),
    [events, selectedDay, selectedCat]
  );

  const eventsByHour = useMemo(() => {
    const map = new Map<number, ScheduleEvent[]>();
    for (const ev of filtered) {
      const h = parseStartHour(ev.timeRange);
      const list = map.get(h) || [];
      list.push(ev);
      map.set(h, list);
    }
    return map;
  }, [filtered]);

  const handleAddEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day, timeRange, title, category, location, cluster, notes }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not schedule transfer.');
        return;
      }
      setShowAdd(false);
      setTitle('');
      setLocation('');
      setNotes('');
      setSelectedDay(day);
      await onRefresh();
    } catch {
      setError('Network error saving schedule entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-8">
      {/* Header matching Mood Indigo LIVE NOW */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b-2 border-[#F8CA48]/30">
        <div>
          <div className="text-xs font-extrabold tracking-widest text-[#D2F27D] mb-1">
            LIVE NOW · INDUSTRIAL DISPATCH
          </div>
          <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
            TRANSFER &amp; AUDIT TIMELINE
          </h2>
          <p className="mt-2 text-sm text-[#FDE9B6]">
            Day-by-day waste-heat valve cut-overs, ZLD water sampling, and BEE PAT audit slots across 5 clusters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[#120B38] border-2 border-[#F8CA48]/50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-colors ${
                viewMode === 'list' ? 'bg-[#F8CA48] text-[#120B38]' : 'text-[#FDE9B6]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-colors ${
                viewMode === 'grid' ? 'bg-[#F8CA48] text-[#120B38]' : 'text-[#FDE9B6]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              7am–12am Grid
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-extrabold rounded-full bg-[#7B141A] border-2 border-[#F8CA48] text-[#F8CA48] hover:bg-[#9E1F27] whitespace-nowrap shrink-0 mood-comic-card"
          >
            <Plus className="w-4 h-4" />
            Schedule Window
          </button>
        </div>
      </div>

      {/* Day Pills & Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedDay('All')}
            className={`px-4 py-2 text-xs font-extrabold rounded-full border-2 whitespace-nowrap transition-colors ${
              selectedDay === 'All'
                ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                : 'bg-[#27186A] text-[#FDE9B6] border-[#F8CA48]/30 hover:border-[#F8CA48]'
            }`}
          >
            All Days
          </button>
          {DAYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDay(d)}
              className={`px-4 py-2 text-xs font-extrabold rounded-full border-2 whitespace-nowrap transition-colors ${
                selectedDay === d
                  ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                  : 'bg-[#27186A] text-[#FDE9B6] border-[#F8CA48]/30 hover:border-[#F8CA48]'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-full bg-[#120B38] border border-[#F8CA48]/35 overflow-x-auto">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setSelectedCat(c)}
              className={`px-3 py-1.5 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${
                selectedCat === c
                  ? 'bg-[#CBA7F5] text-[#120B38]'
                  : 'text-[#FDE9B6]/80 hover:text-[#FFF8E7]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#27186A] border-2 border-[#F8CA48]/40 p-10 text-center text-sm text-[#FDE9B6]">
          No scheduled operations for this filter. Switch day or add a new dispatch window.
        </div>
      ) : viewMode === 'list' ? (
        /* Mood Indigo Violet Event List Cards with location ↗ */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((ev) => {
            const active = selectedEvent?.id === ev.id;
            return (
            <article
              key={ev.id}
              onClick={() => setSelectedEvent(active ? null : ev)}
              className={`symbio-flash-card cursor-pointer rounded-2xl border-2 p-5 flex flex-col gap-3 mood-comic-card ${
                active ? 'bg-[#352287] border-[#F8CA48] ring-2 ring-[#F8CA48]' : 'bg-[#27186A] border-[#F8CA48]/45 hover:border-[#F8CA48]'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-mono font-bold text-[#F8CA48] tabular-nums">{ev.timeRange}</span>
                <span className="font-bold text-[#CBA7F5]">
                  {ev.day} · {ev.category}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#FFF8E7]">{ev.title}</h3>
              <p className="text-xs text-[#FDE9B6]/90 leading-relaxed">{ev.notes}</p>
              <div className="mt-auto pt-3 border-t border-[#F8CA48]/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-[#D2F27D] font-semibold">
                  <MapPin className="w-3.5 h-3.5" />
                  {ev.location}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
                <span className="flex items-center gap-1.5 text-[#FDE9B6]/80">
                  <Calendar className="w-3.5 h-3.5 text-[#F8CA48]" />
                  {ev.cluster}
                </span>
              </div>
            </article>
            );
          })}
        </div>
      ) : (
        /* Mood Indigo Vertical Hourly Grid (7am – 12am) */
        <div className="rounded-2xl bg-[#120B38] border-2 border-[#F8CA48]/60 overflow-hidden mood-comic-card">
          <div className="bg-[#27186A] px-5 py-3 border-b-2 border-[#F8CA48]/35 flex items-center justify-between text-xs font-extrabold text-[#F8CA48]">
            <span>HOURLY DISPATCH BOARD · 7AM – 12AM</span>
            <span className="text-[#D2F27D]">{filtered.length} Windows Active</span>
          </div>
          <div className="divide-y divide-[#F8CA48]/15 max-h-[600px] overflow-y-auto">
            {HOURS.map((hour) => {
              const items = eventsByHour.get(hour) || [];
              return (
                <div key={hour} className="grid grid-cols-[68px_1fr] min-h-[58px]">
                  <div className="px-3 py-3 text-xs font-mono font-bold text-[#F8CA48] bg-[#1A104F] border-r border-[#F8CA48]/20 tabular-nums">
                    {formatHourLabel(hour)}
                  </div>
                  <div className="p-2 flex flex-wrap items-center gap-2">
                    {items.length === 0 ? (
                      <span className="text-[11px] text-[#FDE9B6]/25 px-2">—</span>
                    ) : (
                      items.map((ev) => (
                        <button
                          type="button"
                          key={ev.id}
                          onClick={() => setSelectedEvent(selectedEvent?.id === ev.id ? null : ev)}
                          className={`symbio-flash-card text-left rounded-xl px-3.5 py-2 border-2 border-[#120B38] flex-1 min-w-[220px] ${CAT_CARD_COLOR[ev.category]}`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                            <span>{ev.category}</span>
                            <span className="font-mono">{ev.timeRange}</span>
                          </div>
                          <div className="font-bold text-sm mt-0.5 leading-snug">{ev.title}</div>
                          <div className="text-[11px] font-semibold opacity-80 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {ev.location} · {ev.cluster}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selectedEvent && (
        <div className="symbio-reveal rounded-2xl bg-[#120B38] border-2 border-[#F8CA48] p-5 sm:p-6 space-y-3 mood-comic-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono font-bold text-[#D2F27D]">
                {selectedEvent.day} · {selectedEvent.timeRange} · {selectedEvent.category}
              </div>
              <h3 className="font-poster text-2xl sm:text-3xl text-[#F8CA48] mt-0.5">
                {selectedEvent.title}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `${selectedEvent.title} | ${selectedEvent.day} ${selectedEvent.timeRange} | ${selectedEvent.location} (${selectedEvent.cluster})`
                    );
                    setCopiedId(selectedEvent.id);
                    window.setTimeout(() => setCopiedId(null), 1500);
                  } catch {
                    // Clipboard blocked
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#27186A] border border-[#F8CA48]/50 text-[#F8CA48] text-xs font-bold"
              >
                {copiedId === selectedEvent.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === selectedEvent.id ? 'Copied' : 'Copy Slot'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close operational window"
                className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#FFF8E7] leading-relaxed">{selectedEvent.notes}</p>
          <div className="flex flex-wrap gap-4 text-xs text-[#FDE9B6]">
            <span>Location: <strong className="text-[#D2F27D]">{selectedEvent.location}</strong></span>
            <span>Cluster: <strong className="text-[#CBA7F5]">{selectedEvent.cluster}</strong></span>
          </div>
        </div>
      )}

      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-schedule-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#1A104F] border-3 border-[#F8CA48] p-6 text-[#FFF8E7] mood-comic-card">
            <div className="flex items-center justify-between mb-4">
              <h3 id="add-schedule-title" className="font-poster text-2xl text-[#F8CA48]">
                SCHEDULE TRANSFER / AUDIT
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close schedule modal"
                className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="mb-3 rounded-lg bg-[#7B141A] border border-[#F8CA48]/50 px-3 py-2 text-xs text-[#FDE9B6]">
                {error}
              </div>
            )}
            <form onSubmit={handleAddEvent} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Day
                  <select
                    value={day}
                    onChange={(e) => setDay(e.target.value as ScheduleEvent['day'])}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ScheduleEvent['category'])}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Title
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Steam Header Pressure Test"
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Time Window
                  <input
                    required
                    value={timeRange}
                    onChange={(e) => setTimeRange(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm font-mono text-[#FFF8E7]"
                  />
                </label>
                <label className="block text-xs font-bold text-[#FDE9B6]">
                  Cluster
                  <select
                    value={cluster}
                    onChange={(e) => setCluster(e.target.value as ClusterZone)}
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
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Facility Location
                <input
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Pipe Bridge Bay 2"
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                />
              </label>
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Operational Notes
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] resize-none"
                />
              </label>
              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 text-xs font-bold rounded-full bg-[#27186A] text-[#FDE9B6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Add Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
