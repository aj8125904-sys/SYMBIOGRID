import type { LanguageCode } from './types';

export interface UiCopy {
  navOverview: string;
  navTwin: string;
  navExchange: string;
  navOptimizer: string;
  navLedger: string;
  navSchedule: string;
  signIn: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  launchTwin: string;
  browseExchange: string;
  quickTour: string;
  kpiCo2: string;
  kpiValue: string;
  kpiListings: string;
  kpiPotential: string;
  liveMatchesTitle: string;
  liveMatchesSubtitle: string;
  seeAllStreams: string;
  authTitle: string;
  authSubtitle: string;
  hardwareTitle: string;
  hardwareSubtitle: string;
}

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  en: {
    navOverview: 'Overview',
    navTwin: '3D Twin',
    navExchange: 'Exchange',
    navOptimizer: 'Optimizer',
    navLedger: 'Ledger',
    navSchedule: 'Live Ops',
    signIn: 'Sign In',
    heroEyebrow: 'Autonomous Industrial Circularity Platform',
    heroTitle: 'Turn factory waste heat into verified profit',
    heroSubtitle:
      'SymbioGrid connects Indian manufacturing clusters to trade flue-gas heat, slag, ZLD water, and biomass in real time — powered by CEA v22.0 accounting, live ESP32-S3 telemetry, a 3D thermal digital twin, and hash-chained CCTS carbon credits.',
    launchTwin: 'Launch 3D Digital Twin',
    browseExchange: 'Browse Streams',
    quickTour: 'Product Guide',
    kpiCo2: 'Tracked CO₂e Abatement',
    kpiValue: 'Projected Annual Value',
    kpiListings: 'Active Stream Listings',
    kpiPotential: 'India WHR Opportunity',
    liveMatchesTitle: 'Live Industrial Matches',
    liveMatchesSubtitle:
      'Auto-scored thermal and circularity opportunities ranked by distance, temperature, and payback.',
    seeAllStreams: 'See all streams',
    authTitle: 'Unified WhatsApp, SMS & Google Login',
    authSubtitle:
      'One-time passcodes never appear inside the app. Open your WhatsApp or Messages chat directly to verify against a salted scrypt hash, or sign in with Google — every access event is recorded in your audit log.',
    hardwareTitle: 'Non-Invasive ESP32-S3 Edge Kit',
    hardwareSubtitle:
      'Deploy read-only Modbus RTU monitoring in hours with zero PLC downtime — clamp-on ultrasonic flowmeters, PT1000 exhaust probes, CT power clamps, and IP65 field enclosures for ₹29,000 per plant node.',
  },
  hinglish: {
    navOverview: 'Overview',
    navTwin: '3D Twin',
    navExchange: 'Exchange',
    navOptimizer: 'Optimizer',
    navLedger: 'Ledger',
    navSchedule: 'Live Ops',
    signIn: 'Sign In',
    heroEyebrow: 'Autonomous Industrial Circularity Platform',
    heroTitle: 'Factory ki waste heat ko verified profit mein badlo',
    heroSubtitle:
      'SymbioGrid Indian factories ko ek real-time grid se jodta hai — flue-gas heat, slag, ZLD water aur biomass ka live exchange, CEA v22.0 carbon math, ESP32-S3 live sensors, aur hash-chained CCTS carbon ledger ke saath.',
    launchTwin: '3D Digital Twin Kholo',
    browseExchange: 'Streams Dekho',
    quickTour: 'Product Guide',
    kpiCo2: 'Tracked CO₂e Bachat',
    kpiValue: 'Saalana Projected Value',
    kpiListings: 'Active Stream Listings',
    kpiPotential: 'India WHR Potential',
    liveMatchesTitle: 'Live Industrial Matches',
    liveMatchesSubtitle:
      'Distance, temperature aur payback ke hisaab se auto-scored circularity matches.',
    seeAllStreams: 'Saari streams dekho',
    authTitle: 'Unified WhatsApp, SMS & Google Login',
    authSubtitle:
      'OTP kabhi app mein show nahi hota. Seedha apne phone ke WhatsApp ya SMS app mein chat kholkar verify karein ya Google Sign-In use karein — AES-256-GCM encryption aur live audit log ke saath.',
    hardwareTitle: 'Non-Invasive ESP32-S3 Edge Kit',
    hardwareSubtitle:
      'Zero PLC downtime ke saath read-only Modbus RTU monitoring lagayein — ultrasonic flowmeter, PT1000 probes, CT power clamp aur IP65 enclosure sirf ₹29,000 per node.',
  },
  hi: {
    navOverview: 'अवलोकन',
    navTwin: '3D ट्विन',
    navExchange: 'एक्सचेंज',
    navOptimizer: 'ऑप्टिमाइज़र',
    navLedger: 'लेज़र',
    navSchedule: 'लाइव ऑप्स',
    signIn: 'लॉगिन',
    heroEyebrow: 'स्वायत्त औद्योगिक सर्कुलैरिटी प्लेटफ़ॉर्म',
    heroTitle: 'फैक्ट्री की वेस्ट हीट को प्रमाणित मुनाफे में बदलें',
    heroSubtitle:
      'सिम्बायोग्रिड भारतीय औद्योगिक क्लस्टरों को वेस्ट हीट, स्लैग, ZLD पानी और बायोमास के रियल-टाइम आदान-प्रदान से जोड़ता है — CEA v22.0 कार्बन गणना, लाइव ESP32-S3 सेंसर और ब्लॉक-हैश CCTS क्रेडिट लेज़र के साथ।',
    launchTwin: '3D डिजिटल ट्विन खोलें',
    browseExchange: 'स्ट्रीम देखें',
    quickTour: 'प्रोडक्ट गाइड',
    kpiCo2: 'कुल CO₂e बचत',
    kpiValue: 'अनुमानित वार्षिक लाभ',
    kpiListings: 'सक्रिय स्ट्रीम लिस्टिंग',
    kpiPotential: 'भारत WHR क्षमता',
    liveMatchesTitle: 'लाइव इंडस्ट्रियल मैच',
    liveMatchesSubtitle:
      'दूरी, तापमान और पेबैक के आधार पर ऑटो-स्कोर किए गए औद्योगिक अवसर।',
    seeAllStreams: 'सभी स्ट्रीम देखें',
    authTitle: 'एन्क्रिप्टेड WhatsApp, SMS और Google लॉगिन',
    authSubtitle:
      'OTP कभी भी ऐप के भीतर नहीं दिखाया जाता। सीधे WhatsApp, SMS या Google से सुरक्षित सत्यापन करें — AES-256-GCM एन्क्रिप्शन और लाइव ऑडिट लॉग सहित।',
    hardwareTitle: 'नॉन-इनवेसिव ESP32-S3 एज किट',
    hardwareSubtitle:
      'बिना PLC डाउनटाइम के रीड-ओनली Modbus RTU मॉनिटरिंग — अल्ट्रासोनिक फ्लोमीटर, PT1000 प्रोब, CT क्लैम्प और IP65 एन्क्लोज़र ₹29,000 प्रति नोड।',
  },
};
