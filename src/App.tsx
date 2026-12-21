import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  Cpu,
  Flame,
  Globe,
  HelpCircle,
  Menu,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { CoachmarkTips } from './components/CoachmarkTips';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  auth,
  firebaseUserToProfile,
  signOutFirebase,
  syncGoogleProfileToFirestore,
} from './lib/firebase';
import { JUDGE_TOUR_STEPS, JudgeTourOverlay } from './components/JudgeTourOverlay';
import type { AppRouteKey } from './components/MoodMenuOverlay';
import { ResilientImage } from './components/ResilientImage';
import { ThermalLoader } from './components/ThermalLoader';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { formatInrLakhs } from './lib/emissions';
import { UI_COPY } from './lib/i18n';
import { IMG_ASSETS } from './lib/twinData';

const AskSymbioBot = lazy(() =>
  import('./components/AskSymbioBot').then((m) => ({ default: m.AskSymbioBot }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const BlueprintView = lazy(() =>
  import('./components/BlueprintView').then((m) => ({ default: m.BlueprintView }))
);
const DigitalTwinScene = lazy(() =>
  import('./components/DigitalTwinScene').then((m) => ({ default: m.DigitalTwinScene }))
);
const ExchangeView = lazy(() =>
  import('./components/ExchangeView').then((m) => ({ default: m.ExchangeView }))
);
const GlobalSearchModal = lazy(() =>
  import('./components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
);
const LedgerTelemetryView = lazy(() =>
  import('./components/LedgerTelemetryView').then((m) => ({ default: m.LedgerTelemetryView }))
);
const MoodMenuOverlay = lazy(() =>
  import('./components/MoodMenuOverlay').then((m) => ({ default: m.MoodMenuOverlay }))
);
const OptimizerView = lazy(() =>
  import('./components/OptimizerView').then((m) => ({ default: m.OptimizerView }))
);
const ScheduleView = lazy(() =>
  import('./components/ScheduleView').then((m) => ({ default: m.ScheduleView }))
);
const ThemesPortalView = lazy(() =>
  import('./components/ThemesPortalView').then((m) => ({ default: m.ThemesPortalView }))
);

function ViewFallback({ label = 'Loading view...' }: { label?: string }) {
  return (
    <div className="min-h-[320px] flex flex-col items-center justify-center gap-3 text-[#FDE9B6]">
      <div className="w-9 h-9 rounded-full border-3 border-[#F8CA48]/30 border-t-[#F8CA48] animate-spin" />
      <span className="text-xs font-extrabold uppercase tracking-widest text-[#F8CA48]">
        {label}
      </span>
    </div>
  );
}
import type {
  DashboardSummary,
  ExchangeContract,
  LanguageCode,
  ScheduleEvent,
  StreamCategory,
  SymbiosisListing,
  TelemetryReading,
  UserProfile,
} from './lib/types';

const PASTEL_FRAMES = [
  'bg-[#D2F27D]',
  'bg-[#F6B6A5]',
  'bg-[#CBA7F5]',
  'bg-[#FCE17A]',
];

export default function App() {
  const autoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [stage, setStage] = useState<'loader' | 'intro' | 'app'>(autoStart ? 'app' : 'loader');
  const [activeTab, setActiveTab] = useState<AppRouteKey>('overview');
  const [lang, setLang] = useState<LanguageCode>('en');
  const [exchangeCategory, setExchangeCategory] = useState<'All' | StreamCategory>('All');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [tipIndex, setTipIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [summary, setSummary] = useState<DashboardSummary>({
    totalListings: 6,
    activeContracts: 2,
    totalCo2SavedTonnes: 56210,
    totalSavingsLakhs: 903.6,
    verifiedNodes: 5,
    ceaBaselineFactor: 0.675,
    ledgerIntegrityOk: true,
  });
  const [listings, setListings] = useState<SymbiosisListing[]>([]);
  const [contracts, setContracts] = useState<ExchangeContract[]>([]);
  const [schedule, setSchedule] = useState<ScheduleEvent[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetryReading[]>([]);

  const { scrollYProgress } = useScroll();
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 300, damping: 32, restDelta: 0.001 });

  const t = UI_COPY[lang];

  const primaryNav: Array<{ key: AppRouteKey; label: string }> = [
    { key: 'schedule', label: 'LIVE OPS' },
    { key: 'exchange', label: 'STREAMS' },
    { key: 'themes', label: 'SOLUTIONS' },
    { key: 'twin', label: '3D TWIN' },
    { key: 'optimizer', label: 'OPTIMIZER' },
    { key: 'ledger', label: 'LEDGER' },
  ];

  const loadData = useCallback(async (tokenOverride?: string | null) => {
    try {
      const activeToken = tokenOverride !== undefined ? tokenOverride : sessionToken;
      const [sumRes, lstRes, ctrRes, schRes, telRes, meRes] = await Promise.all([
        fetch('/api/summary'),
        fetch('/api/listings'),
        fetch('/api/contracts'),
        fetch('/api/schedule'),
        fetch('/api/telemetry?tick=1'),
        fetch('/api/auth/me', {
          credentials: 'same-origin',
          headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
        }),
      ]);

      if (sumRes.ok) setSummary(await sumRes.json());
      if (lstRes.ok) {
        const d = await lstRes.json();
        setListings(d.listings || []);
      }
      if (ctrRes.ok) {
        const d = await ctrRes.json();
        setContracts(d.contracts || []);
      }
      if (schRes.ok) {
        const d = await schRes.json();
        setSchedule(d.events || []);
      }
      if (telRes.ok) {
        const d = await telRes.json();
        setTelemetry(d.readings || []);
      }
      if (meRes.ok) {
        const d = await meRes.json();
        setUser(d.user || null);
      }
    } catch {
      // Transient error handled gracefully
    }
  }, [sessionToken]);

  useEffect(() => {
    try {
      localStorage.removeItem('symbio_token');
    } catch {
      // Ignore storage access errors
    }
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        void syncGoogleProfileToFirestore(fbUser)
          .then((profile) => setUser(profile))
          .catch(() => setUser(firebaseUserToProfile(fbUser)));
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (stage !== 'app') setStage('app');
        setMenuOpen(false);
        setAuthModalOpen(false);
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [stage]);

  const handleAuthSuccess = (profile: UserProfile, token?: string) => {
    const nextToken = token !== undefined ? token : sessionToken;
    if (token !== undefined) {
      setSessionToken(token || null);
    }
    setUser(profile);
    void loadData(nextToken);
  };

  const handleLogout = async () => {
    await Promise.allSettled([
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }),
      signOutFirebase(),
    ]);
    setSessionToken(null);
    setUser(null);
    setAuthModalOpen(false);
    notify('Signed out of SymbioGrid.', 'info');
  };

  const jumpToExchangeCategory = (cat: StreamCategory) => {
    setExchangeCategory(cat);
    setActiveTab('exchange');
  };

  const navigateTab = (key: AppRouteKey) => {
    if (key === 'exchange') setExchangeCategory('All');
    setActiveTab(key);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const startJudgeTour = () => {
    setTipIndex(null);
    setTourStep(0);
    setActiveTab(JUDGE_TOUR_STEPS[0].tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleTourStepChange = (nextIdx: number) => {
    setTourStep(nextIdx);
    const nextStep = JUDGE_TOUR_STEPS[nextIdx];
    if (nextStep) {
      setActiveTab(nextStep.tab);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  if (stage === 'loader') {
    return <ThermalLoader onComplete={() => setStage('intro')} />;
  }

  if (stage === 'intro') {
    return (
      <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#1A104F]">
        <Suspense fallback={<ViewFallback label="Loading 3D corridor..." />}>
          <DigitalTwinScene
            mode="intro"
            contracts={contracts}
            telemetry={telemetry}
            onEnterWorkspace={() => setStage('app')}
            onOpenAuth={() => {
              setStage('app');
              setAuthModalOpen(true);
            }}
            onQuickNavigate={(tab) => {
              setActiveTab(tab);
              setStage('app');
            }}
            onOpenTips={() => {
              setStage('app');
              setTipIndex(0);
            }}
            className="w-full h-full"
          />
        </Suspense>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
      <div
        className="min-h-screen flex flex-col bg-[#1A104F] text-[#FFF8E7] mood-mandala-bg"
        data-state={activeTab}
      >
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-40 h-16 border-b-2 border-[#F8CA48]/45 bg-[#120B38] shadow-[0_6px_24px_rgba(9,5,31,0.75)] print:hidden">
          <div className="mx-auto h-full max-w-[1360px] px-4 md:px-7 flex items-center justify-between gap-4">
            {/* Left: Menu Hamburger + Wordmark */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTipIndex(null);
                  setMenuOpen(true);
                }}
                aria-label="Open full navigation menu"
                className="w-10 h-10 rounded-full bg-[#27186A] border-2 border-[#F8CA48] text-[#F8CA48] flex items-center justify-center hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => navigateTab('overview')}
                className="font-poster text-2xl sm:text-[26px] tracking-wider text-[#F8CA48] hover:text-[#FFF8E7] transition-colors whitespace-nowrap shrink-0 leading-none"
              >
                SYMBIOGRID
              </button>
            </div>

            {/* Center: Single-line primary nav links */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-5 text-xs font-extrabold tracking-wider"
            >
              {primaryNav.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigateTab(item.key)}
                    className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                      active ? 'text-[#F8CA48]' : 'text-[#FDE9B6]/80 hover:text-[#FFF8E7]'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <motion.span
                        layoutId="mood-nav-underline"
                        className="absolute left-0 right-0 -bottom-[20px] h-[3px] bg-[#F8CA48]"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right: Global Search (Ctrl+K) + ? Tips Button + Torn Crimson REGISTER / User Button */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAuthModalOpen(false);
                  setSearchOpen(true);
                }}
                aria-label="Open global search (Ctrl+K)"
                title="Search platform (Ctrl+K)"
                className="flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#27186A] border-2 border-[#F8CA48]/70 text-[#F8CA48] hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors shrink-0 text-xs font-extrabold"
              >
                <Search className="w-4 h-4" />
                <span className="hidden sm:inline">SEARCH</span>
                <kbd className="hidden xl:inline px-1.5 py-0.5 rounded bg-[#120B38]/80 text-[10px] font-mono text-[#FDE9B6] border border-[#F8CA48]/30">
                  ⌘K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setTourStep(null);
                  setTipIndex((prev) => (prev === null ? 0 : (prev + 1) % 3));
                }}
                aria-label="Toggle quick tips"
                title="Quick Tips (1/3)"
                className="w-9 h-9 rounded-full bg-[#27186A] border-2 border-[#CBA7F5] text-[#FDE9B6] flex items-center justify-center hover:bg-[#CBA7F5] hover:text-[#120B38] transition-colors shrink-0"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 sm:px-5 py-2 bg-[#7B141A] hover:bg-[#9E1F27] border-2 border-[#F8CA48] text-[#F8CA48] font-poster text-sm sm:text-base tracking-wider whitespace-nowrap shrink-0 mood-ticket-clip transition-transform hover:-translate-y-0.5"
              >
                {user ? user.name.split(' ')[0].toUpperCase() : 'REGISTER'}
              </button>
            </div>
          </div>

          {/* Golden scroll progress hairline */}
          {activeTab !== 'twin' && (
            <motion.div
              className="h-[3px] w-full origin-left bg-gradient-to-r from-[#F8CA48] via-[#D2F27D] to-[#CBA7F5]"
              style={{ scaleX: smoothScroll }}
            />
          )}
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 pb-20">
          <AnimatePresence mode="wait">
            {activeTab === 'twin' ? (
              <motion.div
                key="twin"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="h-[calc(100vh-4rem)] min-h-[560px] w-full"
              >
                <Suspense fallback={<ViewFallback label="Loading 3D corridor..." />}>
                  <DigitalTwinScene
                    mode="twin"
                    contracts={contracts}
                    telemetry={telemetry}
                    onSelectStreamForExchange={jumpToExchangeCategory}
                    onOpenAuth={() => setAuthModalOpen(true)}
                    onQuickNavigate={(tab) => navigateTab(tab)}
                    onOpenTips={() => setTipIndex(0)}
                    className="w-full h-full"
                  />
                </Suspense>
              </motion.div>
            ) : (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="mx-auto max-w-[1360px] px-4 md:px-7 py-8 md:py-11"
              >
                {activeTab === 'overview' && (
                  <div className="space-y-14">
                    {/* Hero Banner */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-6 space-y-5">
                        <div className="inline-flex items-center gap-2 text-xs font-extrabold tracking-widest text-[#D2F27D]">
                          <Flame className="w-4 h-4 text-[#F8CA48]" />
                          REAL-TIME INDUSTRIAL SYMBIOSIS NETWORK
                        </div>
                        <h1 className="font-poster text-5xl sm:text-6xl xl:text-7xl leading-[0.94] text-[#F8CA48] drop-shadow-[0_4px_0_#120B38]">
                          {t.heroTitle.toUpperCase()}
                        </h1>
                        <p className="text-base text-[#FDE9B6] leading-relaxed max-w-xl font-medium">
                          {t.heroSubtitle}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => navigateTab('twin')}
                            className="flex items-center gap-2 px-6 py-3 bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] border-2 border-[#120B38] font-poster text-lg tracking-wider mood-ticket-shadow whitespace-nowrap transition-transform hover:-translate-y-0.5"
                          >
                            {t.launchTwin.toUpperCase()}
                            <ArrowRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateTab('themes')}
                            className="px-6 py-3 bg-[#7B141A] hover:bg-[#9E1F27] text-[#F8CA48] border-2 border-[#F8CA48] font-poster text-lg tracking-wider mood-ticket-clip whitespace-nowrap transition-transform hover:-translate-y-0.5"
                          >
                            EXPLORE SOLUTIONS
                          </button>
                          <button
                            type="button"
                            onClick={startJudgeTour}
                            className="flex items-center gap-1.5 px-4 py-3 rounded-full bg-[#27186A] border-2 border-[#D2F27D] text-[#D2F27D] text-xs font-extrabold hover:bg-[#D2F27D] hover:text-[#120B38] transition-colors whitespace-nowrap"
                          >
                            <Compass className="w-4 h-4" />
                            {t.quickTour}
                          </button>
                        </div>

                        {/* Language Selector (EN / Hinglish / हिंदी) */}
                        <div className="flex items-center gap-2 text-xs text-[#FDE9B6]/80 pt-1">
                          <Globe className="w-3.5 h-3.5 text-[#F8CA48]" />
                          {(['en', 'hinglish', 'hi'] as LanguageCode[]).map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => setLang(code)}
                              className={`px-2.5 py-1 rounded-full transition-colors font-bold ${
                                lang === code
                                  ? 'bg-[#F8CA48] text-[#120B38]'
                                  : 'bg-[#27186A] text-[#FDE9B6] hover:text-[#FFF8E7]'
                              }`}
                            >
                              {code === 'en' ? 'English' : code === 'hinglish' ? 'Hinglish' : 'हिंदी'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="lg:col-span-6 relative">
                        <div className="rounded-3xl overflow-hidden border-4 border-[#F8CA48] bg-[#120B38] mood-comic-card min-h-[300px] sm:min-h-[360px]">
                          <ResilientImage
                            src={IMG_ASSETS.hero}
                            alt="Clean industrial eco-park with waste heat recovery pipelines and curved steel gateway arch"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setStage('intro')}
                          className="mt-3 sm:mt-0 sm:absolute sm:bottom-4 sm:right-4 px-4 py-2 rounded-full bg-[#120B38]/95 border-2 border-[#F8CA48] text-xs font-extrabold text-[#F8CA48] hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors"
                        >
                          ↺ Replay 3D Street Walk-In
                        </button>
                      </div>
                    </section>

                    {/* Pastel Comic KPI Strip */}
                    <section className="grid grid-cols-2 lg:grid-cols-4 gap-5 tabular-nums">
                      <div className="symbio-flash-card rounded-2xl bg-[#D2F27D] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                          {t.kpiCo2}
                        </div>
                        <div className="mt-1 font-poster text-3xl sm:text-4xl">
                          {summary.totalCo2SavedTonnes.toLocaleString('en-IN')} t
                        </div>
                        <div className="mt-1 text-xs font-bold opacity-80">CEA v22.0: 0.675 kg/kWh</div>
                      </div>
                      <div className="symbio-flash-card rounded-2xl bg-[#F8CA48] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                          {t.kpiValue}
                        </div>
                        <div className="mt-1 font-poster text-3xl sm:text-4xl">
                          {formatInrLakhs(summary.totalSavingsLakhs)}
                        </div>
                        <div className="mt-1 text-xs font-bold opacity-80">Active listings &amp; contracts</div>
                      </div>
                      <div className="symbio-flash-card rounded-2xl bg-[#CBA7F5] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                          {t.kpiListings}
                        </div>
                        <div className="mt-1 font-poster text-3xl sm:text-4xl">{summary.totalListings}</div>
                        <div className="mt-1 text-xs font-bold opacity-80">
                          {summary.activeContracts} matched contracts
                        </div>
                      </div>
                      <div className="symbio-flash-card rounded-2xl bg-[#F6B6A5] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                          {t.kpiPotential}
                        </div>
                        <div className="mt-1 font-poster text-3xl sm:text-4xl">83 Mtoe</div>
                        <div className="mt-1 text-xs font-bold opacity-80">
                          Ledger: {summary.ledgerIntegrityOk === false ? 'Check' : 'SHA-256 Verified'}
                        </div>
                      </div>
                    </section>

                    {/* Pastel Gradient Spotlight Streams Carousel */}
                    <section className="space-y-5">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <div className="text-xs font-extrabold tracking-widest text-[#CBA7F5] mb-1">
                            AUTO-SCORED SYMBIOSIS SHOWCASE
                          </div>
                          <h2 className="font-poster text-3xl sm:text-4xl text-[#F8CA48] leading-none">
                            {t.liveMatchesTitle.toUpperCase()}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTab('exchange')}
                          className="px-4 py-2 rounded-full bg-[#27186A] border-2 border-[#F8CA48] text-xs font-extrabold text-[#F8CA48] hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors whitespace-nowrap"
                        >
                          {t.seeAllStreams} →
                        </button>
                      </div>

                      <div className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory">
                        {listings.slice(0, 4).map((item, idx) => (
                          <article
                            key={item.id}
                            onClick={() => navigateTab('exchange')}
                            className={`symbio-flash-card min-w-[285px] sm:min-w-[320px] snap-start rounded-3xl ${PASTEL_FRAMES[idx % PASTEL_FRAMES.length]} text-[#120B38] border-3 border-[#120B38] p-3 flex flex-col cursor-pointer mood-comic-card`}
                          >
                            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border-2 border-[#120B38]">
                              <ResilientImage
                                src={item.imagePath}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="pt-3 px-1 flex-1 flex flex-col">
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7B141A]">
                                {item.category} · {item.cluster}
                              </div>
                              <h3 className="mt-1 font-poster text-2xl leading-tight text-[#120B38]">
                                {item.title}
                              </h3>
                              <div className="mt-auto pt-3 border-t-2 border-[#120B38]/15 flex items-center justify-between text-xs font-mono font-bold tabular-nums">
                                <span>{item.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr</span>
                                <span className="text-[#7B141A]">
                                  {formatInrLakhs(item.annualCostSavingLakhs)}/yr
                                </span>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>

                    {/* Industrial Capabilities Banner */}
                    <section className="rounded-3xl mood-crimson-bg border-4 border-[#F8CA48] p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mood-comic-card">
                      <div className="space-y-2 max-w-2xl">
                        <div className="text-xs font-extrabold tracking-widest text-[#FDE9B6]">
                          END-TO-END DECARBONISATION ARCHITECTURE
                        </div>
                        <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
                          SOLUTIONS &amp; COMPLIANCE HUB
                        </h2>
                        <p className="text-sm text-[#FFF8E7]/90 leading-relaxed">
                          Inspect our 7 core industrial modules — OT Security, Energy Security, Decarbonisation, Circular Resource Exchange, AI Retrofit Forecasting, Smart Eco-Park Infrastructure, and Operator Skill &amp; Guided Ops — across 7 regional hubs with 12 searchable operator FAQs.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTab('themes')}
                        className="px-7 py-3.5 bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] border-2 border-[#120B38] font-poster text-xl tracking-wider mood-ticket-shadow whitespace-nowrap shrink-0"
                      >
                        VIEW SOLUTIONS →
                      </button>
                    </section>

                    {/* Hardware Kit + Account Split Row */}
                    <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="rounded-3xl bg-[#120B38] border-3 border-[#F8CA48]/70 p-6 sm:p-7 flex flex-col justify-between gap-5 mood-comic-card">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-[#D2F27D]">
                            <ShieldCheck className="w-4 h-4" />
                            WHATSAPP, SMS &amp; GOOGLE SIGN-IN
                          </div>
                          <h3 className="mt-2 font-poster text-3xl text-[#FFF8E7]">{t.authTitle}</h3>
                          <p className="mt-2 text-sm text-[#FDE9B6] leading-relaxed">{t.authSubtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAuthModalOpen(true)}
                          className="self-start px-5 py-2.5 bg-[#7B141A] hover:bg-[#9E1F27] border-2 border-[#F8CA48] text-[#F8CA48] font-poster text-base tracking-wider mood-ticket-clip"
                        >
                          {user ? 'OPEN ACCOUNT & AUDIT LOG' : 'LOGIN / REGISTER NOW'}
                        </button>
                      </div>

                      <div className="rounded-3xl bg-[#120B38] border-3 border-[#CBA7F5]/70 p-6 sm:p-7 flex flex-col justify-between gap-5 mood-comic-card">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-[#F8CA48]">
                            <Cpu className="w-4 h-4" />
                            ₹29,000 ESP32-S3 EDGE RETROFIT KIT
                          </div>
                          <h3 className="mt-2 font-poster text-3xl text-[#FFF8E7]">{t.hardwareTitle}</h3>
                          <p className="mt-2 text-sm text-[#FDE9B6] leading-relaxed">
                            {t.hardwareSubtitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTab('blueprint')}
                          className="self-start px-5 py-2.5 rounded-full bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] font-extrabold text-xs mood-ticket-shadow"
                        >
                          CONFIGURE EDGE KIT &amp; ROLLOUT →
                        </button>
                      </div>
                    </section>
                  </div>
                )}

                {activeTab !== 'overview' && (
                  <Suspense fallback={<ViewFallback />}>
                    {activeTab === 'schedule' && (
                      <ScheduleView events={schedule} onRefresh={loadData} />
                    )}

                    {activeTab === 'exchange' && (
                      <ExchangeView
                        listings={listings}
                        contracts={contracts}
                        initialCategory={exchangeCategory}
                        user={user}
                        sessionToken={sessionToken}
                        onRefresh={loadData}
                        onNotify={notify}
                      />
                    )}

                    {activeTab === 'themes' && (
                      <ThemesPortalView onJumpToTab={(tab) => navigateTab(tab)} />
                    )}

                    {activeTab === 'optimizer' && (
                      <OptimizerView user={user} listings={listings} contracts={contracts} />
                    )}

                    {activeTab === 'ledger' && (
                      <LedgerTelemetryView
                        sessionToken={sessionToken}
                        onTelemetryUpdate={setTelemetry}
                        onRefreshSummary={loadData}
                      />
                    )}

                    {activeTab === 'blueprint' && <BlueprintView focusSection="kit" onNotify={notify} />}

                    {activeTab === 'contact' && <BlueprintView focusSection="contact" onNotify={notify} />}
                  </Suspense>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {activeTab !== 'twin' && (
          <footer className="border-t-2 border-[#F8CA48]/35 bg-[#120B38] print:hidden">
            <div className="mx-auto max-w-[1360px] px-4 md:px-7 sm:pr-48 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold text-[#FDE9B6]">
              <div className="font-poster text-lg tracking-wider text-[#F8CA48]">
                SYMBIOGRID · INDUSTRIAL SYMBIOSIS NETWORK
              </div>
              <div className="flex flex-wrap items-center justify-center gap-5">
                <button type="button" onClick={startJudgeTour} className="text-[#D2F27D] hover:underline">
                  {t.quickTour}
                </button>
                <button type="button" onClick={() => navigateTab('blueprint')} className="hover:text-[#F8CA48]">
                  Edge Kit &amp; Rollout
                </button>
                <button type="button" onClick={() => navigateTab('contact')} className="hover:text-[#F8CA48]">
                  Contact &amp; Pilot
                </button>
                <button type="button" onClick={() => setStage('intro')} className="hover:text-[#F8CA48]">
                  Replay 3D Street Walk-In
                </button>
                <button type="button" onClick={() => setAuthModalOpen(true)} className="hover:text-[#F8CA48]">
                  Security &amp; Audit
                </button>
              </div>
            </div>
          </footer>
        )}

        {menuOpen && (
          <Suspense fallback={null}>
            <MoodMenuOverlay
              isOpen={menuOpen}
              activeTab={activeTab}
              onSelect={navigateTab}
              onClose={() => setMenuOpen(false)}
              onOpenAuth={() => setAuthModalOpen(true)}
              onReplayIntro={() => setStage('intro')}
              isSignedIn={Boolean(user)}
            />
          </Suspense>
        )}

        <CoachmarkTips
          tipIndex={menuOpen || authModalOpen ? null : tipIndex}
          onNext={() => setTipIndex((prev) => (prev === null ? null : prev < 2 ? prev + 1 : null))}
          onSkip={() => setTipIndex(null)}
        />

        {authModalOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={authModalOpen}
              onClose={() => setAuthModalOpen(false)}
              user={user}
              sessionToken={sessionToken}
              onAuthSuccess={handleAuthSuccess}
              onLogout={handleLogout}
              onNotify={notify}
            />
          </Suspense>
        )}

        {tourStep !== null && (
          <JudgeTourOverlay
            stepIndex={tourStep}
            onStepChange={handleTourStepChange}
            onClose={() => setTourStep(null)}
          />
        )}

        {searchOpen && (
          <Suspense fallback={null}>
            <GlobalSearchModal
              isOpen={searchOpen}
              onClose={() => setSearchOpen(false)}
              onNavigate={(tab) => navigateTab(tab)}
            />
          </Suspense>
        )}

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {activeTab !== 'twin' && tourStep === null && !menuOpen && !authModalOpen && !searchOpen && (
          <Suspense fallback={null}>
            <AskSymbioBot />
          </Suspense>
        )}
      </div>
    </MotionConfig>
    </ErrorBoundary>
  );
}
