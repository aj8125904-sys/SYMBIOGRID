import fs from 'node:fs';
import path from 'node:path';

const IMG_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');
const OUT_DIR = path.resolve(process.cwd(), 'public');
fs.mkdirSync(OUT_DIR, { recursive: true });

function imgDataUri(filename) {
  const full = path.join(IMG_DIR, filename);
  const buf = fs.readFileSync(full);
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

const IMG = {
  gate: imgDataUri('deck_gate_emblem_1797789379899.jpg'),
  horizon: imgDataUri('deck_thermal_horizon_1797789419817.jpg'),
  hardware: imgDataUri('deck_edge_hardware_1797789381208.jpg'),
  turbine: imgDataUri('cluster_waste_heat_turbine_1797783340247.jpg'),
  cement: imgDataUri('cluster_cement_circular_kiln_1797783340351.jpg'),
  hero: imgDataUri('hero_industrial_symbiosis_1797783340138.jpg'),
  zld: imgDataUri('cluster_water_zld_plant_1797783339565.jpg'),
  biomass: imgDataUri('cluster_solar_biomass_hub_1797783339284.jpg'),
};

const SHARED_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

  :root {
    --obsidian: #0E0A07;
    --basalt: #18120D;
    --parchment: #EFE8DA;
    --sand: #E2D6BF;
    --gold: #C89B44;
    --gold-bright: #F2CE74;
    --gold-dim: #7F6128;
    --crimson: #6E1815;
    --crimson-bright: #A3241F;
    --ink-dark: #1A130D;
    --ink-muted: #5A4935;
    --ink-light: #F6EFE2;
    --ink-gold-muted: #CBB997;
    --emerald: #2D6A4F;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    background: var(--obsidian);
    color: var(--ink-light);
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .serif { font-family: 'Cinzel', Georgia, serif; }
  .editorial { font-family: 'Cormorant Garamond', Georgia, serif; }
  .mono { font-family: 'JetBrains Mono', monospace; }

  .slide {
    position: relative;
    width: 1280px;
    height: 720px;
    overflow: hidden;
    flex-shrink: 0;
  }

  /* Signature Egyptian-museum corner frame & fluted gold accents */
  .gold-border-inset {
    position: absolute;
    inset: 14px;
    border: 1px solid rgba(200, 155, 68, 0.42);
    pointer-events: none;
    z-index: 5;
  }
  .gold-border-inset::before,
  .gold-border-inset::after {
    content: '';
    position: absolute;
    width: 14px;
    height: 14px;
    border: 2px solid var(--gold-bright);
  }
  .gold-border-inset::before { top: -2px; left: -2px; border-right: 0; border-bottom: 0; }
  .gold-border-inset::after { bottom: -2px; right: -2px; border-left: 0; border-top: 0; }

  .parchment-bg {
    background:
      radial-gradient(ellipse at 18% 12%, rgba(255,255,255,0.65), transparent 55%),
      radial-gradient(ellipse at 85% 90%, rgba(200,155,68,0.16), transparent 55%),
      linear-gradient(155deg, #F5EFE2 0%, #E7DCC5 55%, #DDD0B4 100%);
    color: var(--ink-dark);
  }
  .obsidian-bg {
    background:
      radial-gradient(ellipse at 72% 22%, rgba(200,155,68,0.15), transparent 50%),
      radial-gradient(ellipse at 15% 88%, rgba(110,24,21,0.28), transparent 48%),
      linear-gradient(160deg, #17110C 0%, #0E0A07 62%, #090604 100%);
    color: var(--ink-light);
  }
  .crimson-bg {
    background:
      radial-gradient(ellipse at 80% 18%, rgba(242,206,116,0.14), transparent 52%),
      radial-gradient(ellipse at 12% 85%, rgba(14,10,7,0.55), transparent 55%),
      linear-gradient(155deg, #5B1412 0%, #3E0D0B 60%, #240807 100%);
    color: var(--ink-light);
  }

  .fluted-pillar {
    position: absolute;
    top: 0; bottom: 0; width: 22px;
    background:
      repeating-linear-gradient(90deg, #5A3F16 0px, #B88B3A 4px, #F2CE74 8px, #9B7228 12px, #3E2A0D 16px, #5A3F16 22px);
    opacity: 0.9;
    z-index: 4;
    box-shadow: 0 0 18px rgba(0,0,0,0.45);
  }
  .fluted-pillar.left { left: 0; }
  .fluted-pillar.right { right: 0; }

  .slide-footer {
    position: absolute;
    left: 40px; right: 40px; bottom: 20px;
    display: flex; align-items: center; justify-content: space-between;
    font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase;
    z-index: 8;
    border-top: 1px solid rgba(200,155,68,0.32);
    padding-top: 8px;
  }
  .thermax-bar {
    position: absolute;
    left: 0; right: 0; bottom: 0; height: 5px;
    background: linear-gradient(90deg, var(--crimson-bright) 0%, var(--gold) 52%, var(--crimson-bright) 100%);
    z-index: 10;
  }

  .eyebrow {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--gold-bright);
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .parchment-bg .eyebrow { color: var(--crimson-bright); }
  .eyebrow::before {
    content: ''; width: 20px; height: 1.5px; background: currentColor; display: inline-block;
  }

  .kpi-card {
    border: 1px solid rgba(200,155,68,0.45);
    background: rgba(14,10,7,0.58);
    padding: 13px 15px;
    border-radius: 6px;
  }
  .parchment-bg .kpi-card {
    background: rgba(255,252,245,0.72);
    border-color: rgba(110,24,21,0.28);
  }
  .photo-frame {
    border: 2px solid var(--gold);
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 18px 42px rgba(0,0,0,0.42);
    position: relative;
  }
  .photo-frame img {
    width: 100%; height: 100%; object-fit: cover; display: block;
  }
  .photo-frame::after {
    content: ''; position: absolute; inset: 0;
    box-shadow: inset 0 0 28px rgba(14,10,7,0.48);
    pointer-events: none;
  }

  .badge-gold {
    display: inline-block;
    padding: 3px 9px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 9.5px; font-weight: 700;
    letter-spacing: 0.12em; text-transform: uppercase;
    background: rgba(200,155,68,0.2);
    border: 1px solid var(--gold);
    color: var(--gold-bright);
    border-radius: 3px;
  }
  .parchment-bg .badge-gold {
    background: rgba(110,24,21,0.1);
    border-color: var(--crimson);
    color: var(--crimson);
  }

  table.deck-tbl {
    width: 100%; border-collapse: collapse; font-size: 11px;
  }
  table.deck-tbl th {
    text-align: left; font-family: 'JetBrains Mono', monospace; font-size: 9.5px;
    letter-spacing: 0.1em; text-transform: uppercase;
    padding: 8px 10px;
    background: rgba(200,155,68,0.22);
    border-bottom: 1.5px solid var(--gold);
    color: var(--gold-bright);
  }
  .parchment-bg table.deck-tbl th {
    background: var(--crimson);
    color: #F6EFE2;
    border-bottom-color: var(--gold);
  }
  table.deck-tbl td {
    padding: 7px 10px;
    border-bottom: 1px solid rgba(200,155,68,0.22);
    vertical-align: top;
  }
  .parchment-bg table.deck-tbl td {
    border-bottom-color: rgba(26,19,13,0.14);
    color: var(--ink-dark);
  }
  .num { text-align: right; font-family: 'JetBrains Mono', monospace; font-weight: 600; }
`;

function buildSlidesHtml(isInteractive) {
  return `
  <!-- COVER SLIDE: Opening Monumental Bronze-Gold Vault Gate -->
  <section class="slide obsidian-bg active" data-slide="0">
    <div style="position:absolute;inset:0;overflow:hidden;">
      <img src="${IMG.gate}" alt="Monumental Bronze Industrial Vault Gate"
           class="${isInteractive ? 'gate-img' : ''}"
           style="width:100%;height:100%;object-fit:cover;filter:brightness(0.72) contrast(1.08);" />
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, rgba(14,10,7,0.18) 0%, rgba(14,10,7,0.72) 72%, rgba(9,6,4,0.92) 100%);"></div>
    </div>
    ${isInteractive ? `<div class="door-left"></div><div class="door-right"></div>` : ''}
    <div class="gold-border-inset"></div>

    <!-- Top Brand Strip -->
    <div style="position:relative;z-index:6;display:flex;justify-content:space-between;align-items:center;padding:34px 52px 0;">
      <div class="mono" style="font-size:11px;letter-spacing:0.24em;color:#F2CE74;font-weight:700;">
        THERMAX &nbsp;·&nbsp; INNOMAX 2.0
      </div>
      <div style="display:flex;align-items:center;gap:10px;background:rgba(163,36,31,0.92);border:1px solid #F2CE74;padding:6px 14px;border-radius:3px;">
        <span class="serif" style="font-size:12px;font-weight:800;letter-spacing:0.18em;color:#FFF5E0;">BUILD FOR BETTER</span>
      </div>
    </div>

    <!-- Center Emblem & Title -->
    <div style="position:relative;z-index:6;height:520px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 80px;">
      <div class="badge-gold" style="margin-bottom:18px;background:rgba(14,10,7,0.76);padding:5px 16px;">
        Conserving Resources, Preserving the Future
      </div>
      <h1 class="serif" style="font-size:74px;font-weight:800;letter-spacing:0.14em;line-height:0.98;color:#F2CE74;text-shadow:0 6px 32px rgba(0,0,0,0.95), 0 2px 0 #4D320E;">
        SYMBIOGRID
      </h1>
      <div style="width:180px;height:2px;background:linear-gradient(90deg,transparent,#F2CE74,transparent);margin:18px 0;"></div>
      <p class="editorial" style="font-size:27px;font-style:italic;font-weight:600;color:#F6EFE2;max-width:760px;line-height:1.3;text-shadow:0 2px 16px rgba(0,0,0,0.9);">
        India&rsquo;s Real-Time Industrial Symbiosis, Waste-Heat Exchange &amp; Verifiable Carbon Ledger
      </p>
      <div style="margin-top:26px;display:flex;gap:16px;font-size:11px;letter-spacing:0.14em;color:#E2D6BF;text-transform:uppercase;" class="mono">
        <span>83 Mtoe/yr Opportunity</span>
        <span style="color:#F2CE74;">◆</span>
        <span>CEA v22.0 · 0.675 kg CO₂/kWh</span>
        <span style="color:#F2CE74;">◆</span>
        <span>₹29,000 Edge Kit</span>
      </div>
    </div>

    <div class="slide-footer" style="color:#CBB997;">
      <span>Team Daffodil &nbsp;·&nbsp; PW Institute of Innovation</span>
      <span class="mono">COVER &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 1 — Project Overview (Parchment + Golden Sunset Eco-Park) -->
  <section class="slide parchment-bg" data-slide="1">
    <div class="fluted-pillar left"></div>
    <div class="fluted-pillar right"></div>
    <div class="gold-border-inset" style="left:30px;right:30px;"></div>

    <div style="position:relative;z-index:6;display:grid;grid-template-columns:1.12fr 0.88fr;gap:34px;padding:42px 58px 60px;height:100%;">
      <div style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="eyebrow">Slide 1 &nbsp;·&nbsp; Project Overview</div>
          <h2 class="serif" style="font-size:38px;font-weight:800;color:#1A130D;margin-top:8px;line-height:1.08;">
            Build for Better —<br/><span style="color:#721B18;">Concept Submission</span>
          </h2>
          <p class="editorial" style="font-size:18px;font-style:italic;color:#4E3E2B;margin-top:10px;line-height:1.4;">
            A full-stack industrial decarbonisation platform turning wasted flue-gas heat, slag, spent steam, and treated ZLD water into contracted cross-plant value.
          </p>
        </div>

        <table class="deck-tbl" style="margin-top:8px;">
          <thead>
            <tr><th style="width:38%;">Submission Field</th><th>SymbioGrid Entry</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>Category / Themes</strong></td><td><strong>Industrial Circularity &amp; Resource Conservation</strong> (Primary) · Decarbonisation · AI/ML · OT Security · Energy Security</td></tr>
            <tr><td><strong>Project Title</strong></td><td><strong>SymbioGrid</strong>: Industrial Symbiosis, 3D Thermal Twin &amp; Carbon Exchange</td></tr>
            <tr><td><strong>College Name</strong></td><td><strong>PW Institute of Innovation</strong></td></tr>
            <tr><td><strong>Team Name</strong></td><td><strong style="color:#721B18;">Team Daffodil</strong></td></tr>
            <tr><td><strong>Academic Profile</strong></td><td>First Year &nbsp;·&nbsp; First Semester &nbsp;·&nbsp; Branch: CS and AI</td></tr>
            <tr><td><strong>Team Members</strong></td><td style="line-height:1.5;">
              <div><strong>1. Aditya Kumar Jha</strong> <span style="color:#5A4935;">— 1st Yr · Sem 1 · CS &amp; AI</span></div>
              <div><strong>2. Ashwini Kumar</strong> <span style="color:#5A4935;">— 1st Yr · Sem 1 · CS &amp; AI</span></div>
              <div><strong>3. Hemant Kumar Jha</strong> <span style="color:#5A4935;">— 1st Yr · Sem 1 · CS &amp; AI</span></div>
            </td></tr>
          </tbody>
        </table>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:8px;">
          <div class="kpi-card">
            <div class="mono" style="font-size:9px;letter-spacing:0.12em;color:#5A4935;text-transform:uppercase;">Live Prototype</div>
            <div class="serif" style="font-size:20px;font-weight:800;color:#721B18;margin-top:2px;">Full-Stack</div>
            <div style="font-size:10px;color:#4E3E2B;">React · Express · Firebase</div>
          </div>
          <div class="kpi-card">
            <div class="mono" style="font-size:9px;letter-spacing:0.12em;color:#5A4935;text-transform:uppercase;">Hardware Cost</div>
            <div class="serif" style="font-size:20px;font-weight:800;color:#1A130D;margin-top:2px;">₹29,000</div>
            <div style="font-size:10px;color:#4E3E2B;">Under ₹50K cap</div>
          </div>
          <div class="kpi-card">
            <div class="mono" style="font-size:9px;letter-spacing:0.12em;color:#5A4935;text-transform:uppercase;">Target Clusters</div>
            <div class="serif" style="font-size:20px;font-weight:800;color:#2D6A4F;margin-top:2px;">5 Hubs</div>
            <div style="font-size:10px;color:#4E3E2B;">Across India</div>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;justify-content:center;gap:14px;">
        <div class="photo-frame" style="height:415px;">
          <img src="${IMG.horizon}" alt="Zero-Carbon Industrial Eco-Park at Golden Sunset" />
          <div style="position:absolute;left:14px;right:14px;bottom:14px;z-index:2;background:rgba(14,10,7,0.78);border:1px solid #C89B44;padding:10px 13px;border-radius:4px;">
            <div class="mono" style="font-size:9px;letter-spacing:0.16em;color:#F2CE74;text-transform:uppercase;">Vision · Zero-Waste Eco-Park</div>
            <div style="font-size:11.5px;color:#F6EFE2;margin-top:2px;">One factory&rsquo;s waste exhaust becomes the neighbouring plant&rsquo;s clean thermal feedstock.</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:rgba(110,24,21,0.09);border-left:3px solid #721B18;border-radius:0 4px 4px 0;">
          <span style="font-size:11px;font-weight:600;color:#1A130D;">Conserving Resources, Preserving the Future</span>
          <span class="mono" style="font-size:10px;color:#721B18;font-weight:700;">VERIFIED &amp; TESTED</span>
        </div>
      </div>
    </div>

    <div class="slide-footer" style="left:58px;right:58px;color:#5A4935;">
      <span>SymbioGrid &nbsp;·&nbsp; Thermax InnoMax 2.0</span>
      <span class="mono">SLIDE 01 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 2 — Problem Statement (Dark Obsidian + Waste-Heat Data Chart) -->
  <section class="slide obsidian-bg" data-slide="2">
    <div class="gold-border-inset"></div>

    <div style="position:relative;z-index:6;display:grid;grid-template-columns:1.08fr 0.92fr;gap:34px;padding:42px 52px 58px;height:100%;">
      <div style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="eyebrow">Slide 2 &nbsp;·&nbsp; Problem Statement</div>
          <h2 class="serif" style="font-size:38px;font-weight:800;color:#F2CE74;margin-top:8px;line-height:1.06;">
            83 Mtoe/yr of Industrial Energy<br/>Vents Into Thin Air
          </h2>
          <p style="font-size:13.5px;color:#E2D6BF;line-height:1.58;margin-top:12px;">
            Indian manufacturing clusters operate as <strong style="color:#F6EFE2;">isolated energy islands</strong>. Forging lines exhaust 250–400&nbsp;&deg;C flue gas into the atmosphere while a pharma plant 2&nbsp;km away burns fossil fuel to generate low-pressure steam and chilled water.
          </p>
        </div>

        <!-- Inline SVG Bar Chart: India Waste-Heat Recovery Potential by Sector -->
        <div style="background:rgba(24,18,13,0.86);border:1px solid rgba(200,155,68,0.45);border-radius:6px;padding:16px 18px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;">
            <span class="mono" style="font-size:10px;letter-spacing:0.14em;color:#F2CE74;font-weight:700;">INDIA 2030 WHR POTENTIAL BY SECTOR (Mtoe/yr)</span>
            <span class="mono" style="font-size:9.5px;color:#CBB997;">Source: BEE / Industry</span>
          </div>
          <svg viewBox="0 0 540 175" width="100%" height="175" xmlns="http://www.w3.org/2000/svg">
            ${[
              { label: 'Cement', val: 20, max: 22, color: '#F2CE74' },
              { label: 'Iron & Steel', val: 18, max: 22, color: '#D9A74A' },
              { label: 'Chemicals', val: 15, max: 22, color: '#C89B44' },
              { label: 'Textiles & Dyeing', val: 11, max: 22, color: '#A3241F' },
              { label: 'Food & Pharma', val: 9, max: 22, color: '#8C3A32' },
              { label: 'Other Mfg.', val: 10, max: 22, color: '#6E5A3E' },
            ].map((row, i) => {
              const y = 10 + i * 27;
              const w = Math.round((row.val / row.max) * 330);
              return `
                <text x="0" y="${y + 14}" fill="#EFE8DA" font-size="11.5" font-family="Plus Jakarta Sans, sans-serif" font-weight="600">${row.label}</text>
                <rect x="128" y="${y + 2}" width="330" height="15" rx="3" fill="rgba(255,255,255,0.06)" />
                <rect x="128" y="${y + 2}" width="${w}" height="15" rx="3" fill="${row.color}" />
                <text x="${138 + w}" y="${y + 14}" fill="#F2CE74" font-size="11" font-family="JetBrains Mono, monospace" font-weight="700">${row.val} Mtoe</text>
              `;
            }).join('')}
          </svg>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">
          <div class="kpi-card">
            <div class="mono" style="font-size:9px;color:#CBB997;">GRID FACTOR (CEA v22.0)</div>
            <div class="mono" style="font-size:19px;font-weight:700;color:#F2CE74;margin-top:3px;">0.675</div>
            <div style="font-size:10px;color:#CBB997;">kg CO₂ per kWh</div>
          </div>
          <div class="kpi-card">
            <div class="mono" style="font-size:9px;color:#CBB997;">PAT CYCLE I BENCHMARK</div>
            <div class="mono" style="font-size:19px;font-weight:700;color:#F2CE74;margin-top:3px;">8.67 Mtoe</div>
            <div style="font-size:10px;color:#CBB997;">Energy saved target</div>
          </div>
          <div class="kpi-card" style="border-color:rgba(163,36,31,0.75);">
            <div class="mono" style="font-size:9px;color:#F2B8B5;">AFFECTED UNITS</div>
            <div class="mono" style="font-size:19px;font-weight:700;color:#F6EFE2;margin-top:3px;">SMEs + Parks</div>
            <div style="font-size:10px;color:#CBB997;">No matching platform</div>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
        <div class="photo-frame" style="flex:1;min-height:280px;">
          <img src="${IMG.turbine}" alt="Industrial Waste Heat Recovery Turbine" />
          <div style="position:absolute;top:12px;left:12px;z-index:2;"><span class="badge-gold" style="background:rgba(14,10,7,0.85);">Unrecovered Thermal Flux</span></div>
        </div>

        <div style="background:rgba(110,24,21,0.34);border:1px solid #A3241F;border-radius:6px;padding:16px 18px;display:flex;flex-direction:column;gap:10px;">
          <div class="mono" style="font-size:10px;letter-spacing:0.15em;color:#F2CE74;font-weight:700;">4 ROOT BOTTLENECKS WE SOLVE</div>
          <div style="font-size:12px;line-height:1.45;color:#F6EFE2;">
            <strong style="color:#F2CE74;">01 · Zero Cross-Plant Visibility:</strong> Neighbouring plants lack a trusted digital exchange for surplus heat, steam, slag, and ZLD water.
          </div>
          <div style="font-size:12px;line-height:1.45;color:#F6EFE2;">
            <strong style="color:#F2CE74;">02 · Fear of PLC Downtime:</strong> SMEs reject invasive retrofits that risk writing to legacy boiler/furnace control systems.
          </div>
          <div style="font-size:12px;line-height:1.45;color:#F6EFE2;">
            <strong style="color:#F2CE74;">03 · Static PDF Energy Audits:</strong> Annual spreadsheets miss real-time ΔT spikes, payback shifts, and flow drops.
          </div>
          <div style="font-size:12px;line-height:1.45;color:#F6EFE2;">
            <strong style="color:#F2CE74;">04 · Unverified Carbon Claims:</strong> No tamper-evident ledger linking physical energy transfer to BRSR Core / CCTS credits.
          </div>
        </div>
      </div>
    </div>

    <div class="slide-footer" style="color:#CBB997;">
      <span>SymbioGrid &nbsp;·&nbsp; Thermax InnoMax 2.0</span>
      <span class="mono">SLIDE 02 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 3 — Why This Problem Matters (Parchment + 3-Scale Impact) -->
  <section class="slide parchment-bg" data-slide="3">
    <div class="fluted-pillar left"></div>
    <div class="fluted-pillar right"></div>
    <div class="gold-border-inset" style="left:30px;right:30px;"></div>

    <div style="position:relative;z-index:6;padding:42px 58px 58px;height:100%;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;">
        <div>
          <div class="eyebrow">Slide 3 &nbsp;·&nbsp; Why This Problem Matters</div>
          <h2 class="serif" style="font-size:38px;font-weight:800;color:#1A130D;margin-top:8px;line-height:1.05;">
            Industrial Urgency Across <span style="color:#721B18;">3 Scales</span>
          </h2>
        </div>
        <div class="badge-gold">Aligned to Net-Zero 2070 &amp; SEBI BRSR</div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-top:6px;">
        <div class="kpi-card" style="padding:20px;border-top:4px solid #721B18;">
          <div class="mono" style="font-size:10px;color:#721B18;font-weight:700;letter-spacing:0.15em;">LOCAL · CLUSTER LEVEL</div>
          <h3 class="serif" style="font-size:22px;color:#1A130D;margin:8px 0;">5 Industrial Hubs</h3>
          <p style="font-size:12px;color:#3E3022;line-height:1.52;">
            Pune-Chakan (Auto/Forge), Ankleshwar GIDC (Chemicals/ZLD), Jamshedpur (Steel/Slag), Sriperumbudur (Pharma/Steam) &amp; Ludhiana (Textile/Biomass) lose crores annually in unshared utilities.
          </p>
          <div class="mono" style="margin-top:12px;font-size:11px;font-weight:700;color:#721B18;">₹9.04 Cr/yr active pilot value</div>
        </div>
        <div class="kpi-card" style="padding:20px;border-top:4px solid #C89B44;">
          <div class="mono" style="font-size:10px;color:#8F671B;font-weight:700;letter-spacing:0.15em;">NATIONAL · INDIA</div>
          <h3 class="serif" style="font-size:22px;color:#1A130D;margin:8px 0;">CCTS &amp; BRSR Mandate</h3>
          <p style="font-size:12px;color:#3E3022;line-height:1.52;">
            Top 1,000 listed Indian firms must disclose auditable Scope 1 &amp; 2 intensity under SEBI BRSR Core Principle 6. Carbon credit prices rise from ~₹1,200/t (2026) toward ₹3,400/tCO₂e (2036).
          </p>
          <div class="mono" style="margin-top:12px;font-size:11px;font-weight:700;color:#8F671B;">83 Mtoe/yr national WHR upside</div>
        </div>
        <div class="kpi-card" style="padding:20px;border-top:4px solid #2D6A4F;">
          <div class="mono" style="font-size:10px;color:#2D6A4F;font-weight:700;letter-spacing:0.15em;">GLOBAL · CLIMATE</div>
          <h3 class="serif" style="font-size:22px;color:#1A130D;margin:8px 0;">CBAM &amp; Export Risk</h3>
          <p style="font-size:12px;color:#3E3022;line-height:1.52;">
            EU CBAM carbon tariffs penalise steel, cement, and aluminium exports without verified decarbonisation. Real-time MRV turns compliance pressure into green export competitiveness.
          </p>
          <div class="mono" style="margin-top:12px;font-size:11px;font-weight:700;color:#2D6A4F;">56,210 tCO₂e/yr tracked abatement</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1.15fr 0.85fr;gap:24px;align-items:center;">
        <!-- Carbon Price Trajectory Chart -->
        <div style="background:rgba(255,252,245,0.8);border:1px solid rgba(110,24,21,0.28);border-radius:6px;padding:15px 18px;">
          <div class="mono" style="font-size:10px;letter-spacing:0.13em;color:#721B18;font-weight:700;margin-bottom:8px;">
            CCTS CARBON CREDIT VALUE TRAJECTORY (₹ / tCO₂e, 2026–2036)
          </div>
          <svg viewBox="0 0 560 155" width="100%" height="155" xmlns="http://www.w3.org/2000/svg">
            <line x1="48" y1="20" x2="48" y2="128" stroke="#5A4935" stroke-width="1"/>
            <line x1="48" y1="128" x2="540" y2="128" stroke="#5A4935" stroke-width="1"/>
            <line x1="48" y1="74" x2="540" y2="74" stroke="rgba(90,73,53,0.18)" stroke-dasharray="4 4"/>
            <line x1="48" y1="24" x2="540" y2="24" stroke="rgba(90,73,53,0.18)" stroke-dasharray="4 4"/>
            <text x="6" y="131" fill="#5A4935" font-size="9.5" font-family="JetBrains Mono">₹1.0k</text>
            <text x="6" y="77" fill="#5A4935" font-size="9.5" font-family="JetBrains Mono">₹2.2k</text>
            <text x="6" y="27" fill="#5A4935" font-size="9.5" font-family="JetBrains Mono">₹3.4k</text>
            <polygon points="48,120 146,105 244,86 342,64 440,42 532,24 532,128 48,128" fill="rgba(163,36,31,0.16)"/>
            <polyline points="48,120 146,105 244,86 342,64 440,42 532,24" fill="none" stroke="#721B18" stroke-width="3"/>
            ${[
              { x: 48, y: 120, yr: '2026', p: '₹1,200' },
              { x: 146, y: 105, yr: '2028', p: '₹1,550' },
              { x: 244, y: 86, yr: '2030', p: '₹2,000' },
              { x: 342, y: 64, yr: '2032', p: '₹2,500' },
              { x: 440, y: 42, yr: '2034', p: '₹2,950' },
              { x: 532, y: 24, yr: '2036', p: '₹3,400' },
            ].map((pt) => `
              <circle cx="${pt.x}" cy="${pt.y}" r="4.5" fill="#C89B44" stroke="#1A130D" stroke-width="1.5"/>
              <text x="${pt.x}" y="${pt.y - 9}" text-anchor="middle" fill="#1A130D" font-size="9" font-family="JetBrains Mono" font-weight="700">${pt.p}</text>
              <text x="${pt.x}" y="144" text-anchor="middle" fill="#5A4935" font-size="9.5" font-family="JetBrains Mono">${pt.yr}</text>
            `).join('')}
          </svg>
        </div>

        <div class="photo-frame" style="height:192px;">
          <img src="${IMG.cement}" alt="Circular Cement Kiln Slag Recovery" />
          <div style="position:absolute;left:10px;right:10px;bottom:10px;z-index:2;background:rgba(14,10,7,0.8);padding:6px 10px;border-radius:3px;font-size:10.5px;color:#F6EFE2;">
            <strong style="color:#F2CE74;">Jamshedpur Steel Belt:</strong> 14,250 tCO₂e/yr avoided via GBFS slag-to-cement substitution.
          </div>
        </div>
      </div>
    </div>

    <div class="slide-footer" style="left:58px;right:58px;color:#5A4935;">
      <span>SymbioGrid &nbsp;·&nbsp; Thermax InnoMax 2.0</span>
      <span class="mono">SLIDE 03 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 4 — Proposed Solution Concept (Oxblood Crimson Arch Chamber) -->
  <section class="slide crimson-bg" data-slide="4">
    <div class="gold-border-inset"></div>

    <div style="position:relative;z-index:6;display:grid;grid-template-columns:1.08fr 0.92fr;gap:30px;padding:40px 50px 56px;height:100%;">
      <div style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="eyebrow">Slide 4 &nbsp;·&nbsp; Proposed Solution Concept</div>
          <h2 class="serif" style="font-size:36px;font-weight:800;color:#F2CE74;margin-top:8px;line-height:1.06;">
            SymbioGrid: The Digital Nervous<br/>System for Circular Clusters
          </h2>
          <p style="font-size:12.8px;color:#F6EFE2;line-height:1.55;margin-top:10px;">
            An end-to-end platform combining a <strong>non-invasive ESP32-S3 read-only sensor node</strong>, a <strong>0–100 automated symbiosis match engine</strong>, an interactive <strong>3D thermal digital twin</strong>, a <strong>Gemini AI retrofit optimizer</strong>, and a <strong>SHA-256 carbon credit ledger</strong>.
          </p>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:11px;">
          ${[
            { n: '01', t: '0–100 Auto-Match Scoring', d: 'Ranks cross-plant deals by distance, temperature ΔT, payback & CO₂e avoided.' },
            { n: '02', t: '3D Thermal Digital Twin', d: 'Interactive corridor with heatmap rings, exploded views & automated flythrough.' },
            { n: '03', t: 'Gemini AI Retrofit Advisor', d: 'Recommends WHRB, VAM chiller & ZLD tie-ins with 10-year ROI & Sankey flows.' },
            { n: '04', t: 'SHA-256 Carbon Ledger', d: 'Every match auto-mints a tamper-evident BRSR Principle 6 / CCTS credit block.' },
            { n: '05', t: 'Zero-Preview OTP + Google Auth', d: 'WhatsApp/SMS OTP never shown in-app (scrypt + AES-256-GCM) + Firebase OAuth.' },
            { n: '06', t: 'Live Ops & Multilingual UI', d: 'Dispatch timeline (7am–12am grid), site audit form & EN / Hinglish / हिंदी.' },
          ].map((c) => `
            <div style="background:rgba(14,10,7,0.52);border:1px solid rgba(242,206,116,0.4);border-radius:5px;padding:10px 12px;">
              <div style="display:flex;align-items:center;gap:7px;">
                <span class="mono" style="font-size:10px;font-weight:700;color:#F2CE74;background:rgba(200,155,68,0.2);padding:2px 6px;border-radius:2px;">${c.n}</span>
                <strong style="font-size:12px;color:#FFF8E7;">${c.t}</strong>
              </div>
              <p style="font-size:10.5px;color:#E2D6BF;margin-top:4px;line-height:1.4;">${c.d}</p>
            </div>
          `).join('')}
        </div>

        <div style="background:rgba(14,10,7,0.65);border-left:3px solid #F2CE74;padding:9px 14px;font-size:11px;color:#F6EFE2;">
          <strong style="color:#F2CE74;">What Makes It Unique:</strong> Unlike static audit PDFs or pure software portals, SymbioGrid couples <em>zero-downtime physical Modbus sensing</em> with <em>live financial matching</em> and <em>cryptographically chained carbon proof</em>.
        </div>
      </div>

      <div style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
        <div class="photo-frame" style="flex:1;min-height:265px;">
          <img src="${IMG.hero}" alt="SymbioGrid Industrial Eco-Park" />
        </div>
        <div style="background:rgba(14,10,7,0.62);border:1px solid rgba(242,206,116,0.45);border-radius:6px;padding:14px 16px;">
          <div class="mono" style="font-size:10px;letter-spacing:0.15em;color:#F2CE74;font-weight:700;margin-bottom:8px;">
            INNOMAX 2.0 THEME ALIGNMENT
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:7px;">
            ${[
              '✓ OT Security (Read-Only Modbus)',
              '✓ Energy Security (Solar + Biomass)',
              '✓ Decarbonisation (CEA v22.0)',
              '✓ Industrial Circularity (Core)',
              '✓ AI & ML Optimization (Gemini)',
              '✓ Future Eco-Park Infrastructure',
              '✓ Guided Operator Skill UX',
            ].map((tag) => `
              <span style="font-size:10px;font-weight:600;color:#FFF8E7;background:rgba(200,155,68,0.2);border:1px solid rgba(242,206,116,0.5);padding:4px 9px;border-radius:3px;">${tag}</span>
            `).join('')}
          </div>
        </div>
      </div>
    </div>

    <div class="slide-footer" style="color:#E2D6BF;">
      <span>SymbioGrid &nbsp;·&nbsp; Thermax InnoMax 2.0</span>
      <span class="mono">SLIDE 04 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 5 — Prototype Design & Working Principle (Dark Obsidian + Architecture Diagram) -->
  <section class="slide obsidian-bg" data-slide="5">
    <div class="gold-border-inset"></div>

    <div style="position:relative;z-index:6;padding:38px 52px 54px;height:100%;display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div class="eyebrow">Slide 5 &nbsp;·&nbsp; Prototype Design &amp; Working Principle</div>
        <h2 class="serif" style="font-size:36px;font-weight:800;color:#F2CE74;margin-top:6px;">
          6-Stage Real-Time Engineering Pipeline
        </h2>
      </div>

      <!-- Inline Architectural Flow Diagram -->
      <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:10px;align-items:stretch;">
        ${[
          { step: '01', svg: '<path d="M12 2c.5 4-3 5.5-3 9a3 3 0 0 0 6 0c0-2-1-3-1-5 2.5 2 4 4.5 4 7a6 6 0 1 1-12 0c0-4.5 3.5-7 6-11z"/>', title: 'Plant Source', sub: '285 °C Flue Gas · ZLD · GBFS Slag · Biomass' },
          { step: '02', svg: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>', title: 'Edge Tap', sub: 'ESP32-S3 + PT1000 + Ultrasonic Flow (Read-Only)' },
          { step: '03', svg: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', title: 'Secure API', sub: 'TLS 1.3 · Zero-Preview OTP · AES-256-GCM · Firebase' },
          { step: '04', svg: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>', title: 'Twin & AI', sub: 'Three.js Heatmap · Gemini Retrofit · ROI Curves' },
          { step: '05', svg: '<circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/>', title: 'Auto-Match', sub: '0–100 Score Contract & Dispatch Schedule' },
          { step: '06', svg: '<path d="M10 13a5 5 0 0 0 7.5.5l2.5-2.5a5 5 0 0 0-7-7L11.5 5.5"/><path d="M14 11a5 5 0 0 0-7.5-.5L4 13a5 5 0 0 0 7 7l1.5-1.5"/>', title: 'MRV Ledger', sub: 'SHA-256 Credit Chain & BRSR Core PDF' },
        ].map((s, idx) => `
          <div style="position:relative;background:linear-gradient(180deg, rgba(200,155,68,0.16) 0%, rgba(24,18,13,0.92) 100%);border:1.5px solid #C89B44;border-radius:6px;padding:16px 10px;text-align:center;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div class="mono" style="font-size:9.5px;color:#F2CE74;font-weight:700;letter-spacing:0.14em;">STAGE ${s.step}</div>
              <div style="width:42px;height:42px;margin:10px auto;border-radius:50%;border:1px solid rgba(242,206,116,0.55);background:rgba(14,10,7,0.68);display:flex;align-items:center;justify-content:center;">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#F2CE74" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s.svg}</svg>
              </div>
              <div class="serif" style="font-size:13.5px;color:#FFF8E7;font-weight:700;">${s.title}</div>
            </div>
            <div style="font-size:10px;color:#E2D6BF;margin-top:8px;line-height:1.38;">${s.sub}</div>
            ${idx < 5 ? `<div style="position:absolute;right:-11px;top:50%;transform:translateY(-50%);color:#F2CE74;font-weight:900;font-size:15px;z-index:3;">▸</div>` : ''}
          </div>
        `).join('')}
      </div>

      <!-- Lower Split: Engineering Stack + ZLD Photo + 10-Week Feasibility -->
      <div style="display:grid;grid-template-columns:1.15fr 0.85fr;gap:24px;">
        <div style="background:rgba(24,18,13,0.88);border:1px solid rgba(200,155,68,0.45);border-radius:6px;padding:16px 18px;display:flex;flex-direction:column;gap:10px;">
          <div class="mono" style="font-size:10px;letter-spacing:0.14em;color:#F2CE74;font-weight:700;">WORKING SOFTWARE &amp; HARDWARE VERIFICATION</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:11.2px;color:#EFE8DA;">
            <div><strong style="color:#F2CE74;">Frontend &amp; 3D:</strong> React 19, TypeScript, Tailwind CSS v4, Three.js WebGL corridor + plant digital twin.</div>
            <div><strong style="color:#F2CE74;">Backend &amp; AI:</strong> Node.js/Express API, Google Gemini Interactions API, CEA v22.0 deterministic engine.</div>
            <div><strong style="color:#F2CE74;">Security &amp; Cloud:</strong> Firebase Auth (Google) + Firestore Rules + Zero-Preview WhatsApp/SMS scrypt OTP.</div>
            <div><strong style="color:#F2CE74;">QA Proof:</strong> 16/16 unit tests passing, live anomaly spike injection, audit log CSV export, zero console errors.</div>
          </div>
          <div style="margin-top:4px;padding-top:9px;border-top:1px solid rgba(200,155,68,0.28);font-size:11.5px;color:#F6EFE2;">
            <strong style="color:#F2CE74;">10-Week Feasibility:</strong> Full-stack web platform, 3D twin, auth, ledger, and AI optimizer are <em>already built &amp; running live</em>. Only clamp-on field sensor assembly &amp; 48-hr bench calibration remain (Weeks 1–10).
          </div>
        </div>

        <div class="photo-frame" style="height:212px;">
          <img src="${IMG.zld}" alt="Zero Liquid Discharge Water Treatment Facility" />
          <div style="position:absolute;left:10px;right:10px;bottom:10px;z-index:2;background:rgba(14,10,7,0.84);border:1px solid #C89B44;padding:7px 10px;border-radius:3px;font-size:10.5px;color:#F6EFE2;">
            <strong style="color:#F2CE74;">Ankleshwar ZLD Stream:</strong> Read-only TDS/flow telemetry feeds live anomaly alerts with zero PLC write access.
          </div>
        </div>
      </div>
    </div>

    <div class="slide-footer" style="color:#CBB997;">
      <span>SymbioGrid &nbsp;·&nbsp; Thermax InnoMax 2.0</span>
      <span class="mono">SLIDE 05 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 6 — Material List + Timeline (Warm Parchment + Museum Hardware Photo + Gantt) -->
  <section class="slide parchment-bg" data-slide="6">
    <div class="fluted-pillar left"></div>
    <div class="fluted-pillar right"></div>
    <div class="gold-border-inset" style="left:30px;right:30px;"></div>

    <div style="position:relative;z-index:6;padding:36px 56px 52px;height:100%;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;">
        <div>
          <div class="eyebrow">Slide 6 &nbsp;·&nbsp; Material List + Timeline</div>
          <h2 class="serif" style="font-size:35px;font-weight:800;color:#1A130D;margin-top:6px;">
            ₹29,000 Hardware BOM &amp; <span style="color:#721B18;">12-Week Roadmap</span>
          </h2>
        </div>
        <span class="badge-gold">42% Below ₹50,000 Cap</span>
      </div>

      <div style="display:grid;grid-template-columns:1.32fr 0.68fr;gap:22px;align-items:start;">
        <table class="deck-tbl">
          <thead>
            <tr><th>Component</th><th>Source</th><th>Qty</th><th style="text-align:right;">Cost (INR)</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>ESP32-S3 Edge Gateway</strong> (Wi-Fi/LTE + RS-485)</td><td>Bought</td><td>1 unit</td><td class="num">₹4,800</td></tr>
            <tr><td><strong>PT1000 Class-A RTD Probes</strong> (up to 450 &deg;C)</td><td>Bought</td><td>2 probes</td><td class="num">₹3,600</td></tr>
            <tr><td><strong>Clamp-On Ultrasonic Flowmeter</strong> (Non-invasive)</td><td>Bought</td><td>1 unit</td><td class="num">₹14,500</td></tr>
            <tr><td><strong>CT Clamp + DIN Power Meter</strong> (Scope 2 kW)</td><td>Bought</td><td>1 set</td><td class="num">₹2,900</td></tr>
            <tr><td><strong>IP65 Enclosure + 24V SMPS + Harness</strong></td><td>Fabricated</td><td>1 kit</td><td class="num">₹3,200</td></tr>
            <tr style="background:rgba(110,24,21,0.12);font-weight:800;">
              <td colspan="3"><strong>TOTAL PER INDUSTRIAL PLANT NODE</strong> (Full-stack cloud/software ₹0 open stack)</td>
              <td class="num" style="color:#721B18;font-size:13px;">₹29,000</td>
            </tr>
          </tbody>
        </table>

        <div class="photo-frame" style="height:218px;">
          <img src="${IMG.hardware}" alt="SymbioGrid ESP32-S3 Edge Telemetry Kit" />
        </div>
      </div>

      <!-- 12-Week Gantt Chart -->
      <div style="background:rgba(255,252,245,0.82);border:1px solid rgba(110,24,21,0.28);border-radius:6px;padding:13px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="mono" style="font-size:10px;letter-spacing:0.14em;color:#721B18;font-weight:700;">12-WEEK IMPLEMENTATION GANTT TIMELINE</span>
          <span class="mono" style="font-size:9px;color:#5A4935;">W1 &nbsp; W2 &nbsp; W3 &nbsp; W4 &nbsp; W5 &nbsp; W6 &nbsp; W7 &nbsp; W8 &nbsp; W9 &nbsp; W10 &nbsp; W11 &nbsp; W12</span>
        </div>
        ${[
          { task: '1. Thermal Audit & Cluster Mapping', start: 0, span: 2, color: '#721B18', status: 'W1–W2' },
          { task: '2. Edge Hardware Procurement & Wiring', start: 1, span: 3, color: '#B07D2B', status: 'W2–W4' },
          { task: '3. Read-Only Modbus Bench & Firmware', start: 3, span: 3, color: '#C89B44', status: 'W4–W6' },
          { task: '4. Live MQTT → 3D Twin & AI Integration', start: 5, span: 3, color: '#2D6A4F', status: 'W6–W8' },
          { task: '5. Pilot Field Clamp Install (No Shutdown)', start: 7, span: 3, color: '#6E1815', status: 'W8–W10' },
          { task: '6. CEA v22.0 Validation, BRSR & Demo', start: 9, span: 3, color: '#1A130D', status: 'W10–W12' },
        ].map((g) => {
          const leftPct = (g.start / 12) * 100;
          const widthPct = (g.span / 12) * 100;
          return `
            <div style="display:grid;grid-template-columns:260px 1fr;gap:14px;align-items:center;margin-top:6px;">
              <span style="font-size:10.5px;font-weight:700;color:#1A130D;">${g.task}</span>
              <div style="position:relative;height:18px;background:rgba(26,19,13,0.08);border-radius:3px;">
                <div style="position:absolute;left:${leftPct}%;width:${widthPct}%;top:1px;bottom:1px;background:${g.color};border-radius:3px;display:flex;align-items:center;justify-content:center;color:#FFF8E7;font-size:8.5px;font-family:'JetBrains Mono',monospace;font-weight:700;">
                  ${g.status}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="slide-footer" style="left:56px;right:56px;color:#5A4935;">
      <span>SymbioGrid &nbsp;·&nbsp; Thermax InnoMax 2.0</span>
      <span class="mono">SLIDE 06 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>

  <!-- SLIDE 7 — Expected Output / Performance Metrics (Dark Obsidian Grand Finale) -->
  <section class="slide obsidian-bg" data-slide="7">
    <div class="gold-border-inset"></div>

    <div style="position:relative;z-index:6;padding:38px 52px 54px;height:100%;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;">
        <div>
          <div class="eyebrow">Slide 7 &nbsp;·&nbsp; Expected Output / Performance Metrics</div>
          <h2 class="serif" style="font-size:38px;font-weight:800;color:#F2CE74;margin-top:6px;line-height:1.05;">
            Verified KPIs &amp; Measurable Impact
          </h2>
        </div>
        <div class="badge-gold">CEA Baseline v22.0 &amp; IPCC AR6</div>
      </div>

      <!-- 6 Crisp Numerical KPI Tiles -->
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;">
        ${[
          { k: 'Temperature Drop (ΔT)', v: '170 °C', s: '285 °C exhaust → 115 °C outlet', c: '#F2CE74' },
          { k: 'Recovery Efficiency', v: '48%', s: 'Configurable 35%–65% load model', c: '#D2F27D' },
          { k: 'CO₂e Abatement (Single Line)', v: '6,420 t/yr', s: '4 MWth forge · 56,210 t/yr cluster', c: '#F2CE74' },
          { k: 'Water / Flow Rate', v: '450 m³/day', s: 'RO+MEE reclaimed permeate reuse', c: '#86EFAC' },
          { k: 'Annual Value Captured', v: '₹9.04 Cr', s: '6 active streams · 2 matched contracts', c: '#F2CE74' },
          { k: 'Payback & Hardware ROI', v: '12–18 mo', s: 'Edge node pays back in < 6 months', c: '#F6B6A5' },
        ].map((item) => `
          <div class="kpi-card" style="padding:16px 18px;border-left:3.5px solid ${item.c};">
            <div class="mono" style="font-size:9.5px;letter-spacing:0.12em;color:#CBB997;text-transform:uppercase;">${item.k}</div>
            <div class="serif" style="font-size:30px;font-weight:800;color:${item.c};margin-top:4px;line-height:1.05;">${item.v}</div>
            <div style="font-size:11px;color:#E2D6BF;margin-top:4px;">${item.s}</div>
          </div>
        `).join('')}
      </div>

      <!-- Lower Verification Strip + Closing Image -->
      <div style="display:grid;grid-template-columns:1.15fr 0.85fr;gap:22px;align-items:center;">
        <div style="background:rgba(110,24,21,0.34);border:1px solid #C89B44;border-radius:6px;padding:16px 20px;">
          <div class="mono" style="font-size:10px;letter-spacing:0.15em;color:#F2CE74;font-weight:700;margin-bottom:8px;">
            LIVE PLATFORM VERIFICATION &amp; SECURITY BENCHMARKS
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11.5px;color:#F6EFE2;">
            <div>✓ <strong>16 / 16 Automated Unit Tests</strong> passing</div>
            <div>✓ <strong>SHA-256 Hash-Chained</strong> credit ledger</div>
            <div>✓ <strong>Read-Only Modbus RTU</strong> (0 PLC writes)</div>
            <div>✓ <strong>Zero-Preview OTP</strong> + Firebase OAuth</div>
            <div>✓ <strong>BRSR Core PDF &amp; CSV</strong> instant export</div>
            <div>✓ <strong>0 Console Errors</strong> · Mobile &amp; Desktop</div>
          </div>
          <div class="editorial" style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(242,206,116,0.35);font-size:18px;font-style:italic;color:#F2CE74;">
            &ldquo;From wasted exhaust to auditable profit — Conserving Resources, Preserving the Future.&rdquo;
          </div>
        </div>

        <div class="photo-frame" style="height:178px;">
          <img src="${IMG.biomass}" alt="Solar and Biomass Renewable Industrial Hub" />
          <div style="position:absolute;left:12px;right:12px;bottom:10px;z-index:2;text-align:center;background:rgba(14,10,7,0.82);padding:5px 10px;border-radius:3px;border:1px solid #C89B44;">
            <span class="serif" style="font-size:13px;letter-spacing:0.14em;color:#F2CE74;font-weight:700;">THANK YOU &nbsp;·&nbsp; SYMBIOGRID</span>
          </div>
        </div>
      </div>
    </div>

    <div class="slide-footer" style="color:#CBB997;">
      <span>SymbioGrid &nbsp;·&nbsp; InnoMax 2.0</span>
      <span class="mono">SLIDE 07 &nbsp;/&nbsp; 07</span>
    </div>
    <div class="thermax-bar"></div>
  </section>
  `;
}

// 1. PRINT-EXACT 16:9 HTML FOR PDF GENERATION
const printHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SymbioGrid — Thermax InnoMax 2.0 Presentation</title>
  <style>
    ${SHARED_CSS}
    @page { size: 1280px 720px; margin: 0; }
    body { margin: 0; padding: 0; background: #0E0A07; }
    .slide { page-break-after: always; break-after: page; }
    .slide:last-child { page-break-after: auto; break-after: auto; }
  </style>
</head>
<body>
  ${buildSlidesHtml(false)}
</body>
</html>`;

// 2. INTERACTIVE ANIMATED MORPH HTML (Egypt-Video Double-Door Gate + Smooth Morph Transitions)
const morphHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SymbioGrid — Interactive Morph Presentation</title>
  <style>
    ${SHARED_CSS}
    body {
      margin: 0; width: 100vw; height: 100vh; overflow: hidden;
      display: flex; align-items: center; justify-content: center;
      background: #070503;
    }
    .stage {
      position: relative;
      width: 1280px; height: 720px;
      transform-origin: center center;
      box-shadow: 0 28px 90px rgba(0,0,0,0.85);
      border-radius: 6px; overflow: hidden;
    }
    .slide {
      position: absolute; inset: 0;
      opacity: 0; pointer-events: none;
      transform: scale(1.06) translateX(48px);
      transition: opacity 0.85s cubic-bezier(0.22, 1, 0.36, 1), transform 0.95s cubic-bezier(0.22, 1, 0.36, 1);
      z-index: 1;
    }
    .slide.active {
      opacity: 1; pointer-events: auto;
      transform: scale(1) translateX(0);
      z-index: 3;
    }
    .slide.leaving {
      opacity: 0;
      transform: scale(0.95) translateX(-48px);
      z-index: 2;
    }
    /* Double-door parting vault gate effect on Cover exit */
    .door-left, .door-right {
      position: absolute; top: 0; bottom: 0; width: 50%; z-index: 4;
      background: linear-gradient(90deg, rgba(24,18,13,0.45), rgba(200,155,68,0.12));
      transition: transform 1.1s cubic-bezier(0.7, 0, 0.2, 1);
      pointer-events: none;
    }
    .door-left { left: 0; border-right: 1px solid rgba(242,206,116,0.5); }
    .door-right { right: 0; border-left: 1px solid rgba(242,206,116,0.5); }
    .slide.leaving .door-left { transform: translateX(-100%); }
    .slide.leaving .door-right { transform: translateX(100%); }
    .slide.leaving .gate-img { transform: scale(1.18); transition: transform 1.1s ease; }

    .controls {
      position: fixed; bottom: 8px; left: 50%; transform: translateX(-50%);
      display: flex; align-items: center; gap: 8px;
      padding: 5px 12px; border-radius: 999px;
      background: rgba(14,10,7,0.92); border: 1px solid rgba(200,155,68,0.55);
      backdrop-filter: blur(8px); z-index: 50;
    }
    .controls button {
      background: transparent; border: 1px solid rgba(200,155,68,0.5);
      color: #F2CE74; padding: 4px 10px; border-radius: 999px;
      font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700;
      cursor: pointer; transition: all 0.2s;
    }
    .controls button:hover { background: #C89B44; color: #0E0A07; }
    .controls .counter { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: #EFE8DA; min-width: 68px; text-align: center; }
    .dots { display: flex; gap: 5px; }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: rgba(200,155,68,0.3); cursor: pointer; transition: all 0.3s; }
    .dot.active { width: 18px; border-radius: 99px; background: #F2CE74; }
  </style>
</head>
<body>
  <div class="stage" id="stage" style="margin-bottom:44px;">
    ${buildSlidesHtml(true)}
  </div>
  <div class="controls">
    <button id="prev">← Prev</button>
    <div class="dots" id="dots"></div>
    <span class="counter" id="counter">Cover</span>
    <button id="next">Next →</button>
    <button id="fs">⛶ Full</button>
    <a href="/TeamDaffodil_PWInstituteOfInnovation.pdf" download="TeamDaffodil_PWInstituteOfInnovation.pdf" style="color:#0E0A07;background:#F2CE74;text-decoration:none;padding:4px 10px;border-radius:999px;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;">PDF ↓</a>
  </div>
  <script>
    const stage = document.getElementById('stage');
    const slides = Array.from(document.querySelectorAll('.slide'));
    const dotsWrap = document.getElementById('dots');
    const counter = document.getElementById('counter');
    let idx = 0;

    function fit() {
      const availH = Math.max(300, window.innerHeight - 54);
      const s = Math.min(window.innerWidth / 1280, availH / 720) * 0.98;
      stage.style.transform = 'scale(' + s + ')';
    }
    fit();
    window.addEventListener('resize', fit);

    slides.forEach((_, i) => {
      const d = document.createElement('span');
      d.className = 'dot' + (i === 0 ? ' active' : '');
      d.onclick = () => go(i);
      dotsWrap.appendChild(d);
    });

    function go(next) {
      const target = Math.max(0, Math.min(slides.length - 1, next));
      if (target === idx) return;
      const old = slides[idx];
      old.classList.remove('active');
      old.classList.add('leaving');
      setTimeout(() => old.classList.remove('leaving'), 1000);
      idx = target;
      slides[idx].classList.add('active');
      Array.from(dotsWrap.children).forEach((d, i) => d.classList.toggle('active', i === idx));
      counter.textContent = idx === 0 ? 'Cover' : 'Slide ' + idx + ' / 7';
    }

    document.getElementById('prev').onclick = () => go(idx - 1);
    document.getElementById('next').onclick = () => go(idx + 1);
    document.getElementById('fs').onclick = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(idx + 1);
      if (e.key === 'ArrowLeft') go(idx - 1);
    });
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(OUT_DIR, 'SymbioGrid_InnoMax2_Print.html'), printHtml);
fs.writeFileSync(path.join(OUT_DIR, 'SymbioGrid_Presentation_Morph.html'), morphHtml);
console.log('Generated SymbioGrid_InnoMax2_Print.html and SymbioGrid_Presentation_Morph.html successfully!');
