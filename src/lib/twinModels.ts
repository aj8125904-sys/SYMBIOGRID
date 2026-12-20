import * as THREE from 'three';

export interface ProceduralTwinResources {
  dispose: () => void;
}

export function createGridGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1526';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Minor dashed subdivisions
  ctx.strokeStyle = 'rgba(232, 155, 45, 0.05)';
  ctx.setLineDash([4, 8]);
  for (let i = step / 2; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Crisp subtle corner crosshair
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(232, 155, 45, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function addContactShadow(group: THREE.Group, radius: number, shadowTex: THREE.CanvasTexture) {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  group.add(disc);
}

/**
 * Monumental steel gateway arch inspired by immersive walk-in corridors.
 */
export function buildGatewayArch(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'GatewayArch';

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2a364f,
    metalness: 0.78,
    roughness: 0.32,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xe89b2d,
    emissive: 0xe89b2d,
    emissiveIntensity: 1.4,
    metalness: 0.4,
    roughness: 0.25,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x161f33,
    metalness: 0.2,
    roughness: 0.78,
  });

  // Outer arch extruded shape with curved portal cutout
  const shape = new THREE.Shape();
  shape.moveTo(-7.2, 0);
  shape.lineTo(-7.2, 6.2);
  shape.quadraticCurveTo(0, 11.4, 7.2, 6.2);
  shape.lineTo(7.2, 0);
  shape.lineTo(4.7, 0);
  shape.lineTo(4.7, 4.9);
  shape.quadraticCurveTo(0, 8.6, -4.7, 4.9);
  shape.lineTo(-4.7, 0);
  shape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.4,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 3,
    curveSegments: 24,
  });
  archGeo.translate(0, 0, -0.7);
  const archMesh = new THREE.Mesh(archGeo, steelMat);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  group.add(archMesh);

  // Glowing inner amber light arch rib
  const ribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.65, 0.2, 0),
    new THREE.Vector3(-4.65, 4.85, 0),
    new THREE.Vector3(-2.6, 6.45, 0),
    new THREE.Vector3(0, 6.95, 0),
    new THREE.Vector3(2.6, 6.45, 0),
    new THREE.Vector3(4.65, 4.85, 0),
    new THREE.Vector3(4.65, 0.2, 0),
  ]);
  const frontRib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 48, 0.1, 8, false), trimMat);
  frontRib.position.z = 0.85;
  const backRib = frontRib.clone();
  backRib.position.z = -0.85;
  group.add(frontRib, backRib);

  // Solid base plinths grounding the arch
  const plinthGeo = new THREE.BoxGeometry(3.2, 0.8, 2.5);
  const leftPlinth = new THREE.Mesh(plinthGeo, plinthMat);
  leftPlinth.position.set(-5.95, 0.4, 0);
  leftPlinth.receiveShadow = true;
  const rightPlinth = leftPlinth.clone();
  rightPlinth.position.x = 5.95;
  group.add(leftPlinth, rightPlinth);

  // Accent crown plate nested cleanly over the arch keystone
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.36, 1.85), trimMat);
  keystone.position.set(0, 8.82, 0);
  group.add(keystone);

  return group;
}

/**
 * Composite 7-part Forge & Waste Heat Boiler Plant.
 */
export function buildForgeBoilerPlant(shadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 4.4, shadowTex);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1d273b, roughness: 0.72, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7c8ea8, roughness: 0.28, metalness: 0.85 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc97b36, roughness: 0.34, metalness: 0.82 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe89b2d, emissive: 0xe89b2d, emissiveIntensity: 1.1, roughness: 0.3 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 4.0), new THREE.MeshStandardMaterial({ color: 0x131b2c, roughness: 0.85 }));
  base.position.y = 0.175;
  base.receiveShadow = true;
  group.add(base);

  // Main turbine hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 3.0), hullMat);
  hall.position.set(-0.2, 1.5, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  hall.userData.explodeOffset = new THREE.Vector3(0, 0.3, 0);
  group.add(hall);

  // Roof monitor skylight
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 1.2), steelMat);
  roof.position.set(-0.2, 2.9, 0);
  roof.userData.explodeOffset = new THREE.Vector3(0, 1.4, 0);
  group.add(roof);

  // Glow strip along hall fascia
  const strip = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.12, 3.05), accentMat);
  strip.position.set(-0.2, 2.48, 0);
  strip.userData.explodeOffset = new THREE.Vector3(0, 0.9, 0);
  group.add(strip);

  // Dual heat-recovery exhaust stacks
  for (let i = 0; i < 2; i++) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 4.6, 20), steelMat);
    stack.position.set(1.55, 2.6, i === 0 ? -0.75 : 0.75);
    stack.castShadow = true;
    stack.userData.explodeOffset = new THREE.Vector3(0.4, 1.6 + i * 0.4, 0);
    group.add(stack);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 10, 20), copperMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(1.55, 4.65, i === 0 ? -0.75 : 0.75);
    collar.userData.explodeOffset = new THREE.Vector3(0.4, 2.2 + i * 0.4, 0);
    group.add(collar);
  }

  // Heat-exchanger drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.4, 20), copperMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(-0.2, 1.45, 1.9);
  drum.castShadow = true;
  drum.userData.explodeOffset = new THREE.Vector3(0, 0.8, 1.1);
  group.add(drum);

  return group;
}

/**
 * Composite Cement Clinker Tower & 3 Slag Silos.
 */
export function buildCementSlagSilo(shadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 4.8, shadowTex);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b465c, roughness: 0.78, metalness: 0.12 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8a97ab, roughness: 0.3, metalness: 0.82 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.25 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 4.4), new THREE.MeshStandardMaterial({ color: 0x131b2c, roughness: 0.85 }));
  base.position.y = 0.175;
  group.add(base);

  // Trio of slag silos
  const xs = [-1.45, 0, 1.45];
  xs.forEach((x, idx) => {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.2, 24), concreteMat);
    silo.position.set(x, 1.95, 0.6);
    silo.castShadow = true;
    silo.userData.explodeOffset = new THREE.Vector3((idx - 1) * 0.4, 0.7, 0);
    group.add(silo);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.55, 24), steelMat);
    cap.position.set(x, 3.82, 0.6);
    cap.userData.explodeOffset = new THREE.Vector3((idx - 1) * 0.4, 1.8, 0);
    group.add(cap);
  });

  // Preheater kiln tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5.2, 1.7), new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.62, metalness: 0.35 }));
  tower.position.set(-1.35, 2.95, -1.0);
  tower.castShadow = true;
  tower.userData.explodeOffset = new THREE.Vector3(-0.6, 1.2, -0.5);
  group.add(tower);

  const gallery = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.48, 0.7), steelMat);
  gallery.position.set(0, 4.18, 0.6);
  gallery.userData.explodeOffset = new THREE.Vector3(0, 2.3, 0);
  group.add(gallery);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), beaconMat);
  beacon.position.set(-1.35, 5.75, -1.0);
  beacon.userData.explodeOffset = new THREE.Vector3(-0.6, 2.4, -0.5);
  group.add(beacon);

  return group;
}

/**
 * Composite ZLD Water Membrane Filtration Hub.
 */
export function buildZldWaterHub(shadowTex: THREE.CanvasTexture, isSoftwareGl: boolean): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 4.1, shadowTex);

  const deckMat = new THREE.MeshStandardMaterial({ color: 0x162232, roughness: 0.76, metalness: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa8bd, roughness: 0.22, metalness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1ea878,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.7,
    transparent: true,
    opacity: isSoftwareGl ? 0.58 : 0.9,
  });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x1ea878, emissive: 0x1ea878, emissiveIntensity: 1.2, roughness: 0.25 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 3.8), deckMat);
  base.position.y = 0.175;
  group.add(base);

  // Membrane columns
  for (let i = 0; i < 4; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.7, 20), glassMat);
    col.position.set(-1.35 + i * 0.9, 1.7, -0.45);
    col.userData.explodeOffset = new THREE.Vector3(0, 1.0 + i * 0.25, -0.4);
    group.add(col);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 8, 20), steelMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-1.35 + i * 0.9, 3.05, -0.45);
    group.add(ring);
  }

  // Stainless manifold header
  const manifold = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.8, 16), steelMat);
  manifold.rotation.z = Math.PI / 2;
  manifold.position.set(0, 3.25, -0.45);
  manifold.userData.explodeOffset = new THREE.Vector3(0, 2.1, 0);
  group.add(manifold);

  // Reclaimed basin water surface
  const pool = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 1.45), glowMat);
  pool.position.set(0, 0.48, 0.95);
  group.add(pool);

  return group;
}

/**
 * Composite Solar Array Canopy & Biomass Co-Firing Silos.
 */
export function buildSolarBiomassHub(shadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 4.3, shadowTex);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.85 });
  const pvMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.22, metalness: 0.65, emissive: 0x075985, emissiveIntensity: 0.45 });
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.0 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.35, 3.9), new THREE.MeshStandardMaterial({ color: 0x131b2c, roughness: 0.85 }));
  base.position.y = 0.175;
  group.add(base);

  // Canopy pillars
  const pillarGeo = new THREE.CylinderGeometry(0.1, 0.1, 3.4, 12);
  [
    [-1.9, -1.3],
    [1.9, -1.3],
    [-1.9, 1.3],
    [1.9, 1.3],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(pillarGeo, steelMat);
    p.position.set(px, 1.9, pz);
    group.add(p);
  });

  // Angled bifacial solar canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 3.6), pvMat);
  canopy.position.set(0, 3.7, 0);
  canopy.rotation.x = 0.14;
  canopy.castShadow = true;
  canopy.userData.explodeOffset = new THREE.Vector3(0, 2.0, 0);
  group.add(canopy);

  const edge = new THREE.Mesh(new THREE.BoxGeometry(4.86, 0.06, 0.08), accentMat);
  edge.position.set(0, 3.45, 1.8);
  edge.userData.explodeOffset = new THREE.Vector3(0, 2.0, 0.3);
  group.add(edge);

  // Twin biomass silos underneath
  [-0.85, 0.85].forEach((sx) => {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.3, 20), siloMat);
    silo.position.set(sx, 1.5, 0);
    silo.userData.explodeOffset = new THREE.Vector3(sx * 0.4, 0.7, 0);
    group.add(silo);
  });

  return group;
}

/**
 * Central SymbioGrid Exchange Core Hub with rotating kinetic turbine rings.
 */
export function buildExchangeCoreHub(shadowTex: THREE.CanvasTexture): {
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
} {
  const group = new THREE.Group();
  addContactShadow(group, 4.2, shadowTex);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x172033, roughness: 0.45, metalness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaab8cf, roughness: 0.24, metalness: 0.9 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xe89b2d, emissive: 0xe89b2d, emissiveIntensity: 1.5, roughness: 0.2 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x1ea878, emissive: 0x1ea878, emissiveIntensity: 1.2, roughness: 0.2 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.6, 8), darkMat);
  plinth.position.y = 0.3;
  plinth.receiveShadow = true;
  group.add(plinth);

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 3.8, 12), steelMat);
  riser.position.y = 2.4;
  riser.castShadow = true;
  group.add(riser);

  const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.65, 24), amberMat);
  coreGlow.position.y = 2.45;
  coreGlow.userData.explodeOffset = new THREE.Vector3(0, 1.1, 0);
  group.add(coreGlow);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.85, 0.7, 8), darkMat);
  crown.position.y = 4.6;
  crown.userData.explodeOffset = new THREE.Vector3(0, 2.2, 0);
  group.add(crown);

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.08, 12, 48), amberMat);
  ringOuter.rotation.x = Math.PI / 2;
  ringOuter.position.y = 2.4;
  ringOuter.userData.explodeOffset = new THREE.Vector3(0, 1.5, 0);
  group.add(ringOuter);

  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 12, 40), emeraldMat);
  ringInner.rotation.x = Math.PI / 2.6;
  ringInner.position.y = 3.2;
  ringInner.userData.explodeOffset = new THREE.Vector3(0, 2.0, 0);
  group.add(ringInner);

  return { group, ringOuter, ringInner };
}

// ============================================================================
// Mood Indigo 2026 Deep Industrial Gully Street Builders (Intro Walk-In Mode)
// ============================================================================

export function createCobblestoneStreetTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#24174e';
  ctx.fillRect(0, 0, w, h);

  // Side curb bands in golden terracotta tint
  ctx.fillStyle = '#38216c';
  ctx.fillRect(0, 0, 56, h);
  ctx.fillRect(w - 56, 0, 56, h);
  ctx.fillStyle = '#f8ca48';
  ctx.fillRect(54, 0, 4, h);
  ctx.fillRect(w - 58, 0, 4, h);

  // Cobblestone paver rows
  const rowH = 32;
  const stoneW = 48;
  for (let r = 0; r < h / rowH; r++) {
    const offset = r % 2 === 0 ? 0 : stoneW / 2;
    for (let c = -1; c < w / stoneW + 1; c++) {
      const sx = c * stoneW + offset;
      const sy = r * rowH;
      if (sx + stoneW < 60 || sx > w - 60) continue;
      const hash = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
      const shade = hash - Math.floor(hash);
      ctx.fillStyle =
        shade > 0.72 ? '#3d2a78' : shade > 0.35 ? '#312066' : '#291a58';
      ctx.fillRect(sx + 3, sy + 3, stoneW - 6, rowH - 6);
      ctx.strokeStyle = 'rgba(248, 202, 72, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 3, sy + 3, stoneW - 6, rowH - 6);
    }
  }

  // Subtle dashed golden center guide line
  ctx.strokeStyle = 'rgba(248, 202, 72, 0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 996, 228);

  // Scalloped decorative dots
  ctx.fillStyle = accentHex;
  for (let x = 44; x < 990; x += 48) {
    ctx.beginPath();
    ctx.arc(x, 34, 6, 0, Math.PI * 2);
    ctx.arc(x, 222, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 82px "Anton", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 112);

  ctx.fillStyle = '#FFF8E7';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 512, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPosterTexture(
  kicker: string,
  title: string,
  metric: string,
  bgHex: string,
  inkHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 384, 512);

  // Bold Mood Indigo poster border
  ctx.strokeStyle = '#120B38';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 356, 484);

  // Subtle decorative sunburst arc
  ctx.fillStyle = 'rgba(18, 11, 56, 0.1)';
  ctx.beginPath();
  ctx.arc(192, 236, 128, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#120B38';
  ctx.fillRect(36, 36, 312, 46);
  ctx.fillStyle = '#F8CA48';
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kicker.toUpperCase(), 192, 60);

  ctx.fillStyle = inkHex;
  ctx.font = 'bold 54px "Anton", Impact, sans-serif';
  const words = title.split(' ');
  let lineY = 175;
  words.slice(0, 3).forEach((w) => {
    ctx.fillText(w.toUpperCase(), 192, lineY);
    lineY += 62;
  });

  ctx.fillStyle = '#120B38';
  ctx.fillRect(36, 412, 312, 60);
  ctx.fillStyle = '#FFF8E7';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(metric, 192, 444);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildGullyBuildingFacade(
  width: number,
  height: number,
  depth: number,
  wallHex: number,
  awningHex: number,
  trimHex: number
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    roughness: 0.8,
    metalness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.45,
    metalness: 0.35,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: awningHex,
    roughness: 0.55,
    metalness: 0.12,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfde9b6,
    emissive: 0xf8ca48,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(depth, height, width), wallMat);
  body.position.y = height / 2;
  body.receiveShadow = true;
  group.add(body);

  // Ornate parapet roof cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(depth + 0.4, 0.45, width + 0.2), trimMat);
  cornice.position.y = height + 0.22;
  group.add(cornice);

  // Street-level striped awning facing lane center (local +X or -X scaled by mirror)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, width - 0.5), awningMat);
  awning.position.set(depth / 2 + 0.55, 3.05, 0);
  awning.rotation.z = -0.3;
  group.add(awning);

  // Illuminated workshop bay doorway on ground floor
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.5, width * 0.48),
    new THREE.MeshStandardMaterial({ color: 0x3b1f75, emissive: awningHex, emissiveIntensity: 0.22, roughness: 0.4 })
  );
  door.position.set(depth / 2 + 0.02, 1.25, 0);
  group.add(door);

  // Glowing upper-floor windows
  const floors = Math.max(1, Math.floor((height - 3.6) / 2.6));
  const cols = Math.max(2, Math.floor(width / 2.4));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const wy = 4.6 + f * 2.5;
      if (wy > height - 1.0) continue;
      const wz = -width / 2 + 1.2 + c * ((width - 2.4) / Math.max(1, cols - 1));
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.9), winMat);
      win.position.set(depth / 2 + 0.04, wy, cols === 1 ? 0 : wz);
      group.add(win);
    }
  }

  return group;
}

export interface WalkingEngineerRig {
  group: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  phase: number;
  baseZ: number;
  dir: number;
  speed: number;
}

export function buildWalkingEngineer(
  jacketHex: number,
  helmetHex: number,
  phase: number,
  x: number,
  z: number,
  dir: number,
  speed: number
): WalkingEngineerRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = dir > 0 ? 0 : Math.PI;

  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.72 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: helmetHex, roughness: 0.25, metalness: 0.15 });

  const legGeo = new THREE.BoxGeometry(0.18, 0.75, 0.2);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.14, 0.375, 0);
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.14, 0.375, 0);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.28), jacketMat);
  torso.position.y = 1.1;

  // High-vis safety band across torso
  const vestBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.08, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xf8ca48, emissive: 0xf8ca48, emissiveIntensity: 0.35 })
  );
  vestBand.position.y = 1.06;

  const armGeo = new THREE.BoxGeometry(0.14, 0.62, 0.16);
  const armL = new THREE.Mesh(armGeo, jacketMat);
  armL.position.set(-0.34, 1.08, 0);
  const armR = new THREE.Mesh(armGeo, jacketMat);
  armR.position.set(0.34, 1.08, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skinMat);
  head.position.y = 1.66;

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    helmetMat
  );
  helmet.position.y = 1.72;

  group.add(legL, legR, torso, vestBand, armL, armR, head, helmet);
  return { group, legL, legR, armL, armR, phase, baseZ: z, dir, speed };
}

/**
 * Iconic green-and-yellow Indian electric auto-rickshaw / industrial AGV shuttle
 * echoing the auto moving through the Mood Indigo gully.
 */
export function buildElectricAgvAuto(): THREE.Group {
  const group = new THREE.Group();

  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.38, metalness: 0.35 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, roughness: 0.32, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xf8ca48, emissiveIntensity: 2.0 });

  // Lower chassis body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 2.5), greenMat);
  chassis.position.y = 0.68;
  group.add(chassis);

  // Yellow upper hood + cowl
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.32, 0.75), yellowMat);
  hood.position.set(0, 1.15, 0.88);
  group.add(hood);

  // Curved canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.22, 2.35), yellowMat);
  roof.position.set(0, 2.02, -0.05);
  group.add(roof);

  // Canopy pillars
  const pillarGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8);
  [
    [-0.68, 0.9],
    [0.68, 0.9],
    [-0.68, -1.05],
    [0.68, -1.05],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(pillarGeo, darkMat);
    p.position.set(px, 1.5, pz);
    group.add(p);
  });

  // Glowing front headlamp
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16), lightMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.82, 1.28);
  group.add(lamp);

  // 3 wheels (front single, rear pair)
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const fw = new THREE.Mesh(wheelGeo, darkMat);
  fw.position.set(0, 0.32, 1.02);
  const rwL = new THREE.Mesh(wheelGeo, darkMat);
  rwL.position.set(-0.78, 0.32, -0.82);
  const rwR = new THREE.Mesh(wheelGeo, darkMat);
  rwR.position.set(0.78, 0.32, -0.82);
  group.add(fw, rwL, rwR);

  return group;
}

/**
 * Kinetic Molten-Heat Pouring Station echoing the iconic 00:16 Mood Indigo chai vendor beat.
 */
export function buildPouringEnergyStation(): {
  group: THREE.Group;
  pourStream: THREE.Mesh;
  liquidFill: THREE.Mesh;
} {
  const group = new THREE.Group();

  const counterMat = new THREE.MeshStandardMaterial({ color: 0x7b141a, roughness: 0.55, metalness: 0.2 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, roughness: 0.28, metalness: 0.85 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc26d2d, roughness: 0.32, metalness: 0.85 });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf8ca48,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    transparent: true,
    opacity: 0.32,
    roughness: 0.1,
    metalness: 0.1,
  });

  // Stall counter
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 3.8), counterMat);
  counter.position.y = 0.625;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 4.05), brassMat);
  counterTop.position.y = 1.32;
  group.add(counterTop);

  // Overhead canopy posts + festive roof
  [
    [-1.1, -1.75],
    [1.1, -1.75],
    [-1.1, 1.75],
    [1.1, 1.75],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 10), brassMat);
    post.position.set(px, 2.65, pz);
    group.add(post);
  });

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.24, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x352287, roughness: 0.5 })
  );
  roof.position.y = 4.02;
  group.add(roof);

  // Tilted pouring vessel (kettle) + amber thermal stream
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 18), copperMat);
  kettle.position.set(0.35, 3.05, 0);
  kettle.rotation.z = 0.52;
  group.add(kettle);

  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 1.35, 12), amberMat);
  pourStream.position.set(0, 2.25, 0);
  group.add(pourStream);

  // Glass collector vessel + animated liquid level
  const glassTank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.95, 20), glassMat);
  glassTank.position.set(0, 1.88, 0);
  group.add(glassTank);

  const liquidFill = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.33, 0.6, 18), amberMat);
  liquidFill.position.set(0, 1.68, 0);
  group.add(liquidFill);

  return { group, pourStream, liquidFill };
}
