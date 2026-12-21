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

  // Deep damp midnight basalt base
  ctx.fillStyle = '#181134';
  ctx.fillRect(0, 0, w, h);

  // Side curb bands in warm sandstone-indigo
  ctx.fillStyle = '#2d1d56';
  ctx.fillRect(0, 0, 56, h);
  ctx.fillRect(w - 56, 0, 56, h);
  ctx.fillStyle = '#f8ca48';
  ctx.fillRect(54, 0, 4, h);
  ctx.fillRect(w - 58, 0, 4, h);

  // Subtle asphalt grit noise across lane
  for (let i = 0; i < 2400; i++) {
    const nx = 60 + Math.random() * (w - 120);
    const ny = Math.random() * h;
    const a = 0.03 + Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,235,190,${a})` : `rgba(8,5,24,${a + 0.04})`;
    ctx.fillRect(nx, ny, 2, 2);
  }

  // Cobblestone paver rows with bevel highlights & darker wet mortar joints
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
        shade > 0.72 ? '#342562' : shade > 0.35 ? '#281b50' : '#201542';
      ctx.fillRect(sx + 3, sy + 3, stoneW - 6, rowH - 6);
      // Warm rim highlight on top edge of stone
      ctx.fillStyle = 'rgba(248, 202, 72, 0.09)';
      ctx.fillRect(sx + 4, sy + 3, stoneW - 8, 2);
      // Dark crevice on bottom edge
      ctx.fillStyle = 'rgba(6, 4, 20, 0.55)';
      ctx.fillRect(sx + 3, sy + rowH - 5, stoneW - 6, 2);
    }
  }

  // Subtle damp stone sheen patches (feathered ellipses, never stark bright ovals)
  const puddles = [
    { x: 170, y: 120, rx: 64, ry: 34 },
    { x: 345, y: 290, rx: 78, ry: 40 },
    { x: 225, y: 430, rx: 56, ry: 28 },
  ];
  puddles.forEach((p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, p.rx);
    g.addColorStop(0, 'rgba(14, 10, 36, 0.38)');
    g.addColorStop(0.65, 'rgba(26, 18, 56, 0.16)');
    g.addColorStop(1, 'rgba(24, 17, 52, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Painted double-dashed amber lane center divider
  ctx.strokeStyle = 'rgba(248, 202, 72, 0.65)';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 22]);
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

export function createCobblestoneRoughnessTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matte damp stone base (~0.72 roughness)
  ctx.fillStyle = '#b8b8b8';
  ctx.fillRect(0, 0, w, h);

  // Subtle paver roughness variance
  const rowH = 32;
  const stoneW = 48;
  for (let r = 0; r < h / rowH; r++) {
    const offset = r % 2 === 0 ? 0 : stoneW / 2;
    for (let c = -1; c < w / stoneW + 1; c++) {
      const hash = Math.sin(r * 19.1 + c * 47.3) * 43758.5453;
      const v = Math.floor(145 + (hash - Math.floor(hash)) * 65);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(c * stoneW + offset + 3, r * rowH + 3, stoneW - 6, rowH - 6);
    }
  }

  // Subtle dampness variance without harsh mirror discs
  const puddles = [
    { x: 170, y: 120, rx: 64, ry: 34 },
    { x: 345, y: 290, rx: 78, ry: 40 },
    { x: 225, y: 430, rx: 56, ry: 28 },
  ];
  puddles.forEach((p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, p.rx);
    g.addColorStop(0, '#6e6e6e');
    g.addColorStop(0.6, '#8c8c8c');
    g.addColorStop(1, 'rgba(184,184,184,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 7);
  return tex;
}

export function createBrickFacadeTexture(wallHex: number, trimHex: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const baseColor = new THREE.Color(wallHex);
  const darker = baseColor.clone().multiplyScalar(0.68);
  const lighter = baseColor.clone().lerp(new THREE.Color(trimHex), 0.16);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical weathering gradient (darker near street kerb)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,240,210,0.06)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(6,4,20,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Architectural brick / stucco horizontal courses
  const rowH = 16;
  const brickW = 32;
  for (let y = 0; y < h; y += rowH) {
    const off = (y / rowH) % 2 === 0 ? 0 : brickW / 2;
    for (let x = -brickW; x < w + brickW; x += brickW) {
      const hash = Math.sin(y * 12.9 + x * 78.2) * 43758.5;
      const t = hash - Math.floor(hash);
      ctx.fillStyle = t > 0.6 ? `#${lighter.getHexString()}` : t < 0.25 ? `#${darker.getHexString()}` : `#${baseColor.getHexString()}`;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(x + off + 1, y + 1, brickW - 2, rowH - 2);
    }
  }
  ctx.globalAlpha = 1;

  // Vertical pilaster trim edges
  ctx.fillStyle = 'rgba(255,232,175,0.12)';
  ctx.fillRect(0, 0, 8, h);
  ctx.fillRect(w - 8, 0, 8, h);

  // Subtle horizontal string-courses between floors
  ctx.fillStyle = `#${trimHex.toString(16).padStart(6, '0')}`;
  ctx.globalAlpha = 0.28;
  [140, 260, 380].forEach((fy) => {
    ctx.fillRect(0, fy, w, 6);
  });
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStripedAwningTexture(baseHex: number, stripeHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const c1 = `#${baseHex.toString(16).padStart(6, '0')}`;
  const c2 = `#${stripeHex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = c2;
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 14, 128);
  }
  // Subtle fabric fold shade gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.32)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSteamPlumeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 244, 224, 0.55)');
  g.addColorStop(0.42, 'rgba(220, 210, 255, 0.25)');
  g.addColorStop(1, 'rgba(180, 165, 240, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createIndigoSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(195, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x09061e) },
      midColor: { value: new THREE.Color(0x1f1458) },
      horizonColor: { value: new THREE.Color(0x522246) },
      glowColor: { value: new THREE.Color(0xf8ca48) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 glowColor;
      varying vec3 vWorldPosition;
      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.34, h));
        col = mix(col, topColor, smoothstep(0.28, 0.92, h));
        float horizonGlow = exp(-abs(dir.y) * 9.0) * max(0.0, -dir.z * 0.65 + 0.35);
        col += glowColor * horizonGlow * 0.24;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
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

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#0d0826');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.strokeStyle = 'rgba(255,248,231,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 968, 200);

  // Marquee glowing bulb dots
  for (let x = 48; x < 988; x += 48) {
    [34, 222].forEach((by) => {
      const g = ctx.createRadialGradient(x, by, 1, x, by, 12);
      g.addColorStop(0, '#FFF8E7');
      g.addColorStop(0.45, accentHex);
      g.addColorStop(1, 'rgba(248,202,72,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, by, 12, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 84px "Anton", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 110);

  ctx.shadowBlur = 0;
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

  // Subtle paper print texture dots
  ctx.fillStyle = 'rgba(18, 11, 56, 0.05)';
  for (let i = 0; i < 420; i++) {
    ctx.fillRect(Math.random() * 384, Math.random() * 512, 2, 2);
  }

  ctx.strokeStyle = '#120B38';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 356, 484);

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

export function buildPipeBridge(spanWidth = 13.6, y = 7.45): THREE.Group {
  const group = new THREE.Group();
  const insulatedMat = new THREE.MeshStandardMaterial({ color: 0x9aa6ba, roughness: 0.34, metalness: 0.84 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc27636, roughness: 0.32, metalness: 0.86 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e2538, roughness: 0.52, metalness: 0.72 });
  const glowRingMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.28 });

  // Horizontal steel truss beams
  [-0.55, 0.55].forEach((oz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.16, 0.14), darkSteel);
    beam.position.set(0, y - 0.36, oz);
    group.add(beam);
  });

  // Main overhead insulated steam & copper condensate pipes
  const pipeSpecs = [
    { oy: 0.0, oz: -0.28, r: 0.22, mat: insulatedMat },
    { oy: 0.16, oz: 0.26, r: 0.14, mat: copperMat },
  ];
  pipeSpecs.forEach((ps) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(ps.r, ps.r, spanWidth + 0.8, 16), ps.mat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, y + ps.oy, ps.oz);
    group.add(pipe);

    // Bolted steel flange collars spaced realistically along span
    [-4.8, -1.8, 1.8, 4.8].forEach((fx) => {
      const flange = new THREE.Mesh(new THREE.TorusGeometry(ps.r + 0.05, 0.04, 8, 18), darkSteel);
      flange.rotation.y = Math.PI / 2;
      flange.position.set(fx, y + ps.oy, ps.oz);
      group.add(flange);
    });
  });

  // Warm telemetry beacon rings under pipe rack
  [-2.6, 2.6].forEach((rx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), glowRingMat);
    strip.position.set(rx, y - 0.45, 0.55);
    group.add(strip);
  });

  return group;
}

export function buildPlanterBollard(leafHex = 0x226e4e): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2a214a, roughness: 0.82, metalness: 0.14 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, roughness: 0.42, metalness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: leafHex, roughness: 0.86, metalness: 0.05 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.62, 8), stoneMat);
  pot.position.y = 0.31;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 16), trimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.61;
  group.add(rim);

  // Layered organic shrub spheres
  const puffs = [
    { x: 0, y: 0.92, z: 0, r: 0.34 },
    { x: 0.19, y: 0.82, z: 0.14, r: 0.24 },
    { x: -0.18, y: 0.84, z: -0.1, r: 0.26 },
  ];
  puffs.forEach((pf) => {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(pf.r, 1), leafMat);
    bush.position.set(pf.x, pf.y, pf.z);
    group.add(bush);
  });

  return group;
}

export function buildCoolingTower(height = 16): THREE.Group {
  const group = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = 4.6 - Math.sin(t * Math.PI * 0.82) * 1.9 + (t > 0.72 ? (t - 0.72) * 1.6 : 0);
    pts.push(new THREE.Vector2(r, t * height));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x191538,
    roughness: 0.86,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  const tower = new THREE.Mesh(geo, mat);
  group.add(tower);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });
  for (let k = 0; k < 3; k++) {
    const ang = (k / 3) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), beaconMat);
    lamp.position.set(Math.cos(ang) * 3.1, height + 0.15, Math.sin(ang) * 3.1);
    group.add(lamp);
  }
  return group;
}

export function buildGullyBuildingFacade(
  width: number,
  height: number,
  depth: number,
  wallHex: number,
  awningHex: number,
  trimHex: number,
  disposableTextures?: THREE.Texture[]
): THREE.Group {
  const group = new THREE.Group();

  const brickTex = createBrickFacadeTexture(wallHex, trimHex);
  const awningTex = createStripedAwningTexture(awningHex, 0xfde9b6);
  if (disposableTextures) {
    disposableTextures.push(brickTex, awningTex);
  }

  const wallMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.84,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.42,
    metalness: 0.45,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x15112c, roughness: 0.46, metalness: 0.78 });
  const glassWinMat = new THREE.MeshStandardMaterial({
    color: 0xf0be68,
    emissive: 0xd98a22,
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.3,
  });
  const dimWinMat = new THREE.MeshStandardMaterial({
    color: 0x2a1f4f,
    emissive: 0x5c4196,
    emissiveIntensity: 0.16,
    roughness: 0.25,
    metalness: 0.52,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(depth, height, width), wallMat);
  body.position.y = height / 2;
  body.receiveShadow = true;
  group.add(body);

  // Ornate parapet roof cornice + dark steel cap
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(depth + 0.46, 0.42, width + 0.24), trimMat);
  cornice.position.y = height + 0.21;
  group.add(cornice);

  // Rooftop cylindrical industrial water tank
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.35, 14), ironMat);
  tank.position.set(0.3, height + 1.05, -width * 0.24);
  group.add(tank);

  // Striped bazaar cloth awning raised clearly above ground-floor posters
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, width - 0.4), awningMat);
  awning.position.set(depth / 2 + 0.62, 3.85, 0);
  awning.rotation.z = -0.3;
  group.add(awning);

  // Awning support brackets
  [-width * 0.38, width * 0.38].forEach((bz) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.06), ironMat);
    strut.position.set(depth / 2 + 0.52, 3.48, bz);
    strut.rotation.z = 0.26;
    group.add(strut);
  });

  // Recessed warm amber ground-floor workshop storefront bay
  const shopFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.85, width * 0.56), ironMat);
  shopFrame.position.set(depth / 2 + 0.03, 1.425, 0);
  group.add(shopFrame);
  const shopGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.42, width * 0.48),
    new THREE.MeshStandardMaterial({
      color: 0xe6ad52,
      emissive: 0x9c5a12,
      emissiveIntensity: 0.32,
      roughness: 0.2,
      metalness: 0.35,
    })
  );
  shopGlass.position.set(depth / 2 + 0.08, 1.32, 0);
  group.add(shopGlass);

  // Warm hanging brass lantern beneath awning
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfad27a })
  );
  lantern.position.set(depth / 2 + 1.06, 3.38, 0);
  group.add(lantern);

  // Framed projecting dark-iron & amber sign blade
  const bladeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.25, 0.14), ironMat);
  bladeFrame.position.set(depth / 2 + 0.52, 5.45, width * 0.4);
  group.add(bladeFrame);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 1.08, 0.16),
    new THREE.MeshStandardMaterial({
      color: awningHex,
      emissive: trimHex,
      emissiveIntensity: 0.18,
      roughness: 0.42,
    })
  );
  blade.position.set(depth / 2 + 0.52, 5.45, width * 0.4);
  group.add(blade);

  // Upper-floor balconies, mullions & realistic alternating lit/unlit windows
  const floors = Math.max(1, Math.floor((height - 3.8) / 2.65));
  const cols = Math.max(2, Math.floor(width / 2.4));
  for (let f = 0; f < floors; f++) {
    const wy = 4.65 + f * 2.55;
    if (wy > height - 1.0) continue;

    // Balcony slab + iron railing on first upper floor
    if (f === 0) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, width * 0.72), ironMat);
      slab.position.set(depth / 2 + 0.38, wy - 0.85, 0);
      group.add(slab);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, width * 0.7), ironMat);
      rail.position.set(depth / 2 + 0.78, wy - 0.52, 0);
      group.add(rail);
    }

    for (let c = 0; c < cols; c++) {
      const wz = -width / 2 + 1.2 + c * ((width - 2.4) / Math.max(1, cols - 1));
      const lit = (f + c + Math.round(height)) % 3 !== 0;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.38, 1.04), ironMat);
      frame.position.set(depth / 2 + 0.03, wy, cols === 1 ? 0 : wz);
      group.add(frame);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.18, 0.86), lit ? glassWinMat : dimWinMat);
      win.position.set(depth / 2 + 0.07, wy, cols === 1 ? 0 : wz);
      group.add(win);
    }
  }

  // Wall-mounted AC condenser box for authentic street realism
  const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.68), new THREE.MeshStandardMaterial({ color: 0xb7bfd1, roughness: 0.58, metalness: 0.35 }));
  acBox.position.set(depth / 2 + 0.22, 4.15, -width * 0.36);
  group.add(acBox);

  return group;
}

export interface WalkingEngineerRig {
  group: THREE.Group;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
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

  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1b2336, roughness: 0.84 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.65 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.68 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.7 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: helmetHex, roughness: 0.24, metalness: 0.16 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, emissive: 0xf8ca48, emissiveIntensity: 0.3 });

  // Pivoted legs with safety boots
  const makeLeg = (ox: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(ox, 0.74, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.48, 6, 10), pantsMat);
    leg.position.y = -0.34;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.26), bootMat);
    boot.position.set(0, -0.68, 0.05);
    legPivot.add(leg, boot);
    return legPivot;
  };
  const legL = makeLeg(-0.12);
  const legR = makeLeg(0.12);

  // Rounded jacket torso + safety harness band
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.38, 8, 12), jacketMat);
  torso.position.y = 1.1;
  torso.scale.set(1.06, 1, 0.72);

  const vestBand = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.075, 16), vestMat);
  vestBand.scale.set(1.05, 1, 0.74);
  vestBand.position.y = 1.06;

  // Pivoted rounded arms
  const makeArm = (ox: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(ox, 1.32, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.4, 6, 10), jacketMat);
    arm.position.y = -0.26;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), skinMat);
    hand.position.y = -0.5;
    armPivot.add(arm, hand);
    return armPivot;
  };
  const armL = makeArm(-0.29);
  const armR = makeArm(0.29);

  // Neck, head & brimmed industrial hard hat
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), skinMat);
  neck.position.y = 1.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), skinMat);
  head.position.y = 1.66;
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmet.position.y = 1.7;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.035, 16), helmetMat);
  brim.position.set(0, 1.69, 0.03);

  group.add(legL, legR, torso, vestBand, armL, armR, neck, head, helmet, brim);
  return { group, legL, legR, armL, armR, phase, baseZ: z, dir, speed };
}

/**
 * Detailed green-and-yellow Indian electric auto-rickshaw / shuttle with
 * clear windshield, passenger bay, taillights, and forward volumetric headlight cone.
 */
export function buildElectricAgvAuto(): THREE.Group {
  const group = new THREE.Group();

  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.3, metalness: 0.42 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, roughness: 0.26, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x10131e, roughness: 0.82 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc5cbd8, roughness: 0.28, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.35, roughness: 0.08, metalness: 0.2 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2d2d, emissive: 0xff2d2d, emissiveIntensity: 2.0 });

  // Lower sculpted body chassis + yellow beltline stripe
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.72, 2.55), greenMat);
  chassis.position.y = 0.68;
  group.add(chassis);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 2.58), yellowMat);
  stripe.position.y = 0.96;
  group.add(stripe);

  // Upper hood + sloped windshield glass
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 0.68), yellowMat);
  hood.position.set(0, 1.18, 0.92);
  group.add(hood);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.62, 0.08), glassMat);
  windshield.position.set(0, 1.62, 0.86);
  windshield.rotation.x = -0.18;
  group.add(windshield);

  // Rounded canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.18, 2.38), yellowMat);
  roof.position.set(0, 2.02, -0.04);
  group.add(roof);

  // Canopy pillars
  const pillarGeo = new THREE.CylinderGeometry(0.042, 0.042, 1.04, 8);
  [
    [-0.68, 0.9],
    [0.68, 0.9],
    [-0.68, -1.08],
    [0.68, -1.08],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(pillarGeo, darkMat);
    p.position.set(px, 1.5, pz);
    group.add(p);
  });

  // Glowing front headlamp + subtle additive ground light cone
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16), headMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.82, 1.3);
  group.add(lamp);

  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.25, 4.6, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffdf8c,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  beamCone.rotation.x = -Math.PI / 2 + 0.16;
  beamCone.position.set(0, 0.45, 3.45);
  group.add(beamCone);

  // Twin rear red taillights
  [-0.56, 0.56].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), tailMat);
    tl.position.set(tx, 0.84, -1.29);
    group.add(tl);
  });

  // Driver silhouette inside cab
  const driver = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 6, 8), darkMat);
  driver.position.set(0, 1.32, 0.34);
  group.add(driver);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc98b63, roughness: 0.72 }));
  driverHead.position.set(0, 1.66, 0.34);
  group.add(driverHead);

  // 3 spoked wheels with metallic hubs
  const makeWheel = (wx: number, wz: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.32, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 20), darkMat);
    tire.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, hub);
    return wg;
  };
  group.add(makeWheel(0, 1.04), makeWheel(-0.78, -0.82), makeWheel(0.78, -0.82));

  return group;
}

/**
 * Kinetic Molten-Heat Pouring Station with sculpted copper vessel, glowing
 * furnace grate, side insulated barrels, and animated amber pour stream.
 */
export function buildPouringEnergyStation(): {
  group: THREE.Group;
  pourStream: THREE.Mesh;
  liquidFill: THREE.Mesh;
} {
  const group = new THREE.Group();

  const counterMat = new THREE.MeshStandardMaterial({ color: 0x6b141a, roughness: 0.56, metalness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf8ca48, roughness: 0.26, metalness: 0.88 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc26d2d, roughness: 0.28, metalness: 0.88 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x1a1530, roughness: 0.54, metalness: 0.72 });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf8ca48,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.65,
    roughness: 0.18,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    transparent: true,
    opacity: 0.3,
    roughness: 0.08,
    metalness: 0.12,
  });

  // Stall counter + recessed glowing brass base trim
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 3.8), counterMat);
  counter.position.y = 0.625;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 4.05), brassMat);
  counterTop.position.y = 1.32;
  group.add(counterTop);

  // Under-counter furnace glow strip
  const emberGrate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 2.2), amberMat);
  emberGrate.position.set(-1.31, 0.58, 0);
  group.add(emberGrate);

  // Canopy posts + festive pitched roof + Edison bulbs
  [
    [-1.1, -1.75],
    [1.1, -1.75],
    [-1.1, 1.75],
    [1.1, 1.75],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 10), brassMat);
    post.position.set(px, 2.68, pz);
    group.add(post);
  });

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(3.25, 0.24, 4.45),
    new THREE.MeshStandardMaterial({ color: 0x2d1c74, roughness: 0.52 })
  );
  roof.position.y = 4.08;
  group.add(roof);

  // Warm hanging Edison bulbs around canopy eaves
  [-1.3, 0, 1.3].forEach((bz) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe49c }));
    bulb.position.set(-1.42, 3.86, bz);
    group.add(bulb);
  });

  // Sculpted Lathe copper kettle pouring molten amber heat stream
  const kettlePts = [
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.42, 0.05),
    new THREE.Vector2(0.56, 0.35),
    new THREE.Vector2(0.44, 0.72),
    new THREE.Vector2(0.32, 0.88),
  ];
  const kettle = new THREE.Mesh(new THREE.LatheGeometry(kettlePts, 24), copperMat);
  kettle.position.set(0.38, 2.9, 0);
  kettle.rotation.z = 0.62;
  group.add(kettle);

  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.048, 1.45, 12), amberMat);
  pourStream.position.set(0, 2.25, 0);
  group.add(pourStream);

  // Glass thermal accumulator vessel + animated glowing liquid level
  const glassTank = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.37, 0.96, 20), glassMat);
  glassTank.position.set(0, 1.88, 0);
  group.add(glassTank);

  const liquidFill = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.33, 0.6, 18), amberMat);
  liquidFill.position.set(0, 1.68, 0);
  group.add(liquidFill);

  // Side insulated thermal barrel drums for industrial realism
  [-2.35, 2.35].forEach((dz) => {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 16), darkIron);
    drum.position.set(0.2, 0.525, dz);
    group.add(drum);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 8, 16), brassMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0.2, 0.72, dz);
    group.add(band);
  });

  return { group, pourStream, liquidFill };
}
