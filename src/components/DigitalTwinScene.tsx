import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunset,
  Tag,
  Zap,
} from 'lucide-react';
import { mapTempToHeatmapHex } from '../lib/symbiosisEngine';
import { TWIN_NODES } from '../lib/twinData';
import type { ExchangeContract, StreamCategory, TelemetryReading, TwinNodeSpec } from '../lib/types';
import {
  buildCementSlagSilo,
  buildCoolingTower,
  buildElectricAgvAuto,
  buildExchangeCoreHub,
  buildForgeBoilerPlant,
  buildGatewayArch,
  buildGullyBuildingFacade,
  buildPipeBridge,
  buildPlanterBollard,
  buildPouringEnergyStation,
  buildSolarBiomassHub,
  buildWalkingEngineer,
  buildZldWaterHub,
  createBannerTexture,
  createCobblestoneRoughnessTexture,
  createCobblestoneStreetTexture,
  createContactShadowTexture,
  createGridGroundTexture,
  createIndigoSkyDome,
  createPosterTexture,
  createSteamPlumeTexture,
  type WalkingEngineerRig,
} from '../lib/twinModels';

export type LightingPreset = 'twilight' | 'daylight' | 'thermal';

interface DigitalTwinSceneProps {
  mode: 'intro' | 'twin';
  contracts?: ExchangeContract[];
  telemetry?: TelemetryReading[];
  onEnterWorkspace?: () => void;
  onOpenAuth?: () => void;
  onQuickNavigate?: (tab: 'schedule' | 'exchange' | 'themes') => void;
  onOpenTips?: () => void;
  onSelectStreamForExchange?: (category: TwinNodeSpec['streamType']) => void;
  className?: string;
}

const PIPE_STREAM_TYPES: StreamCategory[] = [
  'Waste Heat',
  'Fly Ash & Slag',
  'Treated ZLD Water',
  'Biomass Residue',
];

const INTRO_ZONES = [
  { at: 0, label: 'Gateway Arch' },
  { at: 0.24, label: 'Symbiosis Lane' },
  { at: 0.52, label: 'Poster Wall' },
  { at: 0.76, label: 'Energy Station' },
  { at: 0.92, label: 'Golden Portal' },
];

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export function DigitalTwinScene({
  mode,
  contracts = [],
  telemetry = [],
  onEnterWorkspace,
  onOpenAuth,
  onQuickNavigate,
  onOpenTips,
  onSelectStreamForExchange,
  className = '',
}: DigitalTwinSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef(mode);
  const explodeRef = useRef(0);
  const presetRef = useRef<LightingPreset>('twilight');
  const heatmapRef = useRef(false);
  const autoTourRef = useRef(false);
  const autoWalkRef = useRef(true);
  const focusNodeRef = useRef<TwinNodeSpec | null>(null);
  const walkProgressRef = useRef(0);
  const onEnterRef = useRef(onEnterWorkspace);
  const manualOrbitRef = useRef(false);
  const activePipeFlagsRef = useRef<boolean[]>([true, true, true, true]);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const [selectedNode, setSelectedNode] = useState<TwinNodeSpec | null>(
    mode === 'twin' ? TWIN_NODES[4] : null
  );
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [explodeValue, setExplodeValue] = useState(0);
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('twilight');
  const [heatmapOn, setHeatmapOn] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [autoTour, setAutoTour] = useState(false);
  const [autoWalk, setAutoWalk] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [walkProgress, setWalkProgress] = useState(0);
  const [portalRevealed, setPortalRevealed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const activeContractCategories = useMemo(() => {
    const set = new Set<StreamCategory>();
    for (const c of contracts) {
      set.add(c.category);
    }
    return set;
  }, [contracts]);

  useEffect(() => {
    activePipeFlagsRef.current = PIPE_STREAM_TYPES.map((st) =>
      contracts.length === 0 ? true : activeContractCategories.has(st)
    );
  }, [activeContractCategories, contracts.length]);

  useEffect(() => {
    modeRef.current = mode;
    if (mode === 'twin') {
      manualOrbitRef.current = false;
      focusNodeRef.current = null;
    }
  }, [mode]);

  useEffect(() => {
    onEnterRef.current = onEnterWorkspace;
  }, [onEnterWorkspace]);

  useEffect(() => {
    explodeRef.current = explodeValue;
  }, [explodeValue]);

  useEffect(() => {
    presetRef.current = lightingPreset;
  }, [lightingPreset]);

  useEffect(() => {
    heatmapRef.current = heatmapOn;
  }, [heatmapOn]);

  useEffect(() => {
    autoTourRef.current = autoTour;
    if (autoTour) {
      manualOrbitRef.current = false;
    }
  }, [autoTour]);

  useEffect(() => {
    autoWalkRef.current = autoWalk;
  }, [autoWalk]);

  const telemetryByNode = useMemo(() => {
    const m = new Map<string, TelemetryReading>();
    for (const r of telemetry) m.set(r.nodeId, r);
    return m;
  }, [telemetry]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x160d44);
    scene.fog = new THREE.FogExp2(0x1d114e, modeRef.current === 'intro' ? 0.0115 : 0.0155);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 240);

    if (modeRef.current === 'intro') {
      camera.position.set(0, 3.6, 68);
      camera.lookAt(0, 3.1, 30);
    } else {
      camera.position.set(20, 14, 24);
      camera.lookAt(0, 1.8, 0.5);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minDistance = 8;
    controls.maxDistance = 48;
    controls.target.set(0, 1.8, 0.5);
    controls.enabled = modeRef.current === 'twin';
    controls.addEventListener('start', () => {
      manualOrbitRef.current = true;
      autoTourRef.current = false;
      focusNodeRef.current = null;
    });

    // Warm festive gold & cool royal-indigo lighting rig
    const hemiLight = new THREE.HemisphereLight(0xcba7f5, 0x1a104f, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe194, 2.2);
    keyLight.position.set(16, 26, 36);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      const d = 24;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 90;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf8ca48, 0.95);
    rimLight.position.set(-18, 12, -20);
    scene.add(rimLight);

    const corePoint = new THREE.PointLight(0xf8ca48, 22, 32, 1.4);
    corePoint.position.set(0, 3.8, 1.0);
    scene.add(corePoint);

    const disposableTextures: THREE.Texture[] = [];

    const groundTex = createGridGroundTexture();
    groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    disposableTextures.push(groundTex);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      color: 0x3b267d,
      roughness: 0.88,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const shadowTex = createContactShadowTexture();
    disposableTextures.push(shadowTex);

    // Mood Indigo twilight atmospheric sky dome (visible in both intro & twilight twin mode)
    const skyDome = createIndigoSkyDome();
    scene.add(skyDome);

    // Distant hyperboloid cooling tower silhouettes behind the industrial corridor/hub
    const coolingTowerL = buildCoolingTower(18);
    coolingTowerL.position.set(-16, 0, -14);
    scene.add(coolingTowerL);

    const coolingTowerR = buildCoolingTower(16);
    coolingTowerR.position.set(18, 0, -18);
    scene.add(coolingTowerR);

    // Subtle rising vapor plumes from cooling towers and molten-heat station
    const steamTex = createSteamPlumeTexture();
    disposableTextures.push(steamTex);
    interface SteamParticle {
      sprite: THREE.Sprite;
      originX: number;
      originY: number;
      originZ: number;
      phase: number;
      speed: number;
      riseHeight: number;
      baseScale: number;
      driftX: number;
    }
    const steamParticles: SteamParticle[] = [];
    const spawnSteamStack = (
      x: number,
      y: number,
      z: number,
      count: number,
      tintHex: number,
      riseHeight: number,
      baseScale: number,
      speed: number
    ) => {
      for (let i = 0; i < count; i++) {
        const sMat = new THREE.SpriteMaterial({
          map: steamTex,
          color: tintHex,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(sMat);
        sprite.position.set(x, y, z);
        scene.add(sprite);
        steamParticles.push({
          sprite,
          originX: x,
          originY: y,
          originZ: z,
          phase: i / count,
          speed,
          riseHeight,
          baseScale,
          driftX: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 3) * 0.25),
        });
      }
    };
    spawnSteamStack(-16, 17.5, -14, isSoftwareGl ? 4 : 7, 0xd8c8f5, 10, 5.2, 0.14);
    spawnSteamStack(18, 15.5, -18, isSoftwareGl ? 4 : 7, 0xd8c8f5, 9, 4.8, 0.13);

    // ------------------------------------------------------------------
    // DEEP INDUSTRIAL SYMBIOSIS STREET CORRIDOR (z = 62 -> 12)
    // ------------------------------------------------------------------
    const walkingRigs: WalkingEngineerRig[] = [];
    let agvAuto: THREE.Group | null = null;
    let pourStationStream: THREE.Mesh | null = null;
    let pourStationFill: THREE.Mesh | null = null;
    let emberPoints: THREE.Points | null = null;
    let emberBasePos: Float32Array | null = null;
    const warmPoolLights: THREE.PointLight[] = [];
    let autoHeadLight: THREE.PointLight | null = null;
    let pourGlowLight: THREE.PointLight | null = null;
    let starPoints: THREE.Points | null = null;

    if (modeRef.current === 'intro') {
      // Twinkling high-altitude night stars above the indigo corridor
      const starCount = isSoftwareGl ? 80 : 220;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * (Math.PI * 0.42);
        const r = 105 + Math.random() * 25;
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = Math.max(12, r * Math.cos(phi));
        starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) + 18;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({
        color: 0xfff3c4,
        size: 0.72,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      starPoints = new THREE.Points(starGeo, starMat);
      scene.add(starPoints);

      // Damp cobblestone lane deck with rain-puddle roughness map
      const streetTex = createCobblestoneStreetTexture();
      streetTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const cobbleRoughTex = createCobblestoneRoughnessTexture();
      cobbleRoughTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      disposableTextures.push(streetTex, cobbleRoughTex);
      const lane = new THREE.Mesh(
        new THREE.PlaneGeometry(11.6, 72),
        new THREE.MeshStandardMaterial({
          map: streetTex,
          roughnessMap: cobbleRoughTex,
          roughness: 1.0,
          metalness: 0.22,
        })
      );
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(0, 0.04, 34);
      lane.receiveShadow = true;
      scene.add(lane);

      // Zone 1: Grand Scalloped Gateway Arch Entrance at z = 56
      const entryArch = buildGatewayArch();
      entryArch.position.set(0, 0, 56);
      scene.add(entryArch);

      const archSignTex = createBannerTexture('SYMBIOGRID', 'ZERO-CARBON INDUSTRIAL EXCHANGE', '#7B141A', '#F8CA48');
      disposableTextures.push(archSignTex);
      const archSign = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 1.92),
        new THREE.MeshBasicMaterial({ map: archSignTex, side: THREE.DoubleSide })
      );
      archSign.position.set(0, 7.65, 57.35);
      scene.add(archSign);

      // Second mid-corridor gateway arch at z = 20
      const innerArch = buildGatewayArch();
      innerArch.position.set(0, 0, 20);
      scene.add(innerArch);

      // Curved tungsten marquee bulbs outlining both gateway arches
      const archBulbCount = 19;
      const archBulbGeo = new THREE.SphereGeometry(0.16, 10, 8);
      const archBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
      const archBulbs = new THREE.InstancedMesh(archBulbGeo, archBulbMat, archBulbCount * 2);
      let abIdx = 0;
      [57.2, 21.2].forEach((az) => {
        for (let i = 0; i < archBulbCount; i++) {
          const ang = Math.PI * (0.06 + (i / (archBulbCount - 1)) * 0.88);
          _dummy.position.set(Math.cos(ang) * 5.8, 3.6 + Math.sin(ang) * 3.85, az);
          _dummy.scale.setScalar(1);
          _dummy.rotation.set(0, 0, 0);
          _dummy.updateMatrix();
          archBulbs.setMatrixAt(abIdx++, _dummy.matrix);
        }
      });
      archBulbs.computeBoundingSphere();
      scene.add(archBulbs);

      // Multi-story Gully Building Facades lining both sides (z = 50 -> 14)
      const leftConfigs = [
        { z: 48, w: 9.5, h: 9.5, wall: 0x352287, awning: 0x7b141a, trim: 0xf8ca48 },
        { z: 38, w: 9.5, h: 11.2, wall: 0x2a1a69, awning: 0xd97706, trim: 0xd2f27d },
        { z: 28, w: 9.5, h: 10.4, wall: 0x451f6e, awning: 0x1e7d5f, trim: 0xf8ca48 },
        { z: 18, w: 9.0, h: 9.2, wall: 0x312066, awning: 0x9e1f27, trim: 0xf6b6a5 },
      ];
      leftConfigs.forEach((cfg) => {
        const b = buildGullyBuildingFacade(
          cfg.w,
          cfg.h,
          5.2,
          cfg.wall,
          cfg.awning,
          cfg.trim,
          disposableTextures
        );
        b.position.set(-9.4, 0, cfg.z);
        scene.add(b);
      });

      const rightConfigs = [
        { z: 48, w: 9.5, h: 10.6, wall: 0x2e1e70, awning: 0x15803d, trim: 0xf8ca48 },
        { z: 38, w: 9.5, h: 9.8, wall: 0x471e63, awning: 0x7b141a, trim: 0xcba7f5 },
        { z: 28, w: 9.5, h: 11.8, wall: 0x2b1a6e, awning: 0xd97706, trim: 0xf8ca48 },
        { z: 18, w: 9.0, h: 9.6, wall: 0x3b2278, awning: 0x0e7490, trim: 0xfce17a },
      ];
      rightConfigs.forEach((cfg) => {
        const b = buildGullyBuildingFacade(
          cfg.w,
          cfg.h,
          5.2,
          cfg.wall,
          cfg.awning,
          cfg.trim,
          disposableTextures
        );
        b.rotation.y = Math.PI;
        b.position.set(9.4, 0, cfg.z);
        scene.add(b);
      });

      // Overhead steel industrial pipe bridges tying both sides of the corridor together
      [44, 34, 24].forEach((pz) => {
        const bridge = buildPipeBridge(13.6, 7.45);
        bridge.position.set(0, 0, pz);
        scene.add(bridge);
      });

      // Curbside planter bollards with organic foliage
      [52, 42, 32, 22].forEach((bz, idx) => {
        const leaf = idx % 2 === 0 ? 0x226e4e : 0x2e8256;
        const pLeft = buildPlanterBollard(leaf);
        pLeft.position.set(-5.05, 0, bz);
        scene.add(pLeft);
        const pRight = buildPlanterBollard(leaf);
        pRight.position.set(5.05, 0, bz);
        scene.add(pRight);
      });

      // Overhead hanging street banners
      const bannerDefs = [
        { z: 49, title: 'SYMBIOGRID', sub: 'ZERO-CARBON INDUSTRIAL EXCHANGE', bg: '#120B38', acc: '#F8CA48' },
        { z: 39, title: '83 MTOE / YR', sub: 'INDIA WASTE HEAT POTENTIAL', bg: '#7B141A', acc: '#FDE9B6' },
        { z: 29, title: 'CIRCULARITY HUB', sub: 'HEAT · SLAG · WATER · BIOMASS', bg: '#27186A', acc: '#D2F27D' },
        { z: 19, title: 'SHA-256 LEDGER', sub: 'CEA v22.0 · 0.675 kg CO₂/kWh', bg: '#120B38', acc: '#CBA7F5' },
      ];
      bannerDefs.forEach((bd) => {
        const tex = createBannerTexture(bd.title, bd.sub, bd.bg, bd.acc);
        disposableTextures.push(tex);
        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(11.4, 1.85),
          new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
        );
        banner.position.set(0, 7.35, bd.z);
        scene.add(banner);
      });

      // Glowing overhead festoon string lights (catenary curves + instanced bulbs)
      const festoonBulbPositions: THREE.Vector3[] = [];
      const stringMat = new THREE.MeshBasicMaterial({ color: 0x3b2278 });
      const bulbColors = [0xf8ca48, 0xf6b6a5, 0xd2f27d, 0xcba7f5, 0xfff8e7];
      for (let z = 54; z >= 16; z -= 4.75) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-6.4, 5.75, z),
          new THREE.Vector3(-3.2, 4.9, z + 0.35),
          new THREE.Vector3(0, 4.65, z),
          new THREE.Vector3(3.2, 4.9, z - 0.35),
          new THREE.Vector3(6.4, 5.75, z),
        ]);
        scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.035, 6, false), stringMat));
        for (let k = 1; k <= 7; k++) {
          festoonBulbPositions.push(curve.getPointAt(k / 8));
        }
      }
      const fBulbGeo = new THREE.SphereGeometry(0.14, 10, 8);
      const fBulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const fBulbs = new THREE.InstancedMesh(fBulbGeo, fBulbMat, festoonBulbPositions.length);
      const tmpColor = new THREE.Color();
      festoonBulbPositions.forEach((pos, idx) => {
        _dummy.position.copy(pos);
        _dummy.scale.setScalar(1);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        fBulbs.setMatrixAt(idx, _dummy.matrix);
        tmpColor.setHex(bulbColors[idx % bulbColors.length]);
        fBulbs.setColorAt(idx, tmpColor);
      });
      if (fBulbs.instanceColor) fBulbs.instanceColor.needsUpdate = true;
      fBulbs.computeBoundingSphere();
      scene.add(fBulbs);

      // Zone 3: Poster Gallery Wall along Left & Right street bays (z = 36 -> 26)
      const posters = [
        { side: -1, z: 36, kicker: 'Carbon Math', title: 'DECARBONISATION', metric: '0.675 kg/kWh', bg: '#D2F27D', ink: '#120B38' },
        { side: -1, z: 31.5, kicker: 'Exchange', title: 'CIRCULARITY HUB', metric: '83 Mtoe / yr', bg: '#F6B6A5', ink: '#120B38' },
        { side: -1, z: 27, kicker: 'Forecasting', title: 'AI OPTIMIZER', metric: '13 mo Payback', bg: '#CBA7F5', ink: '#120B38' },
        { side: 1, z: 36, kicker: 'Read-Only', title: 'MODBUS RTU', metric: 'Zero Write-Back', bg: '#FCE17A', ink: '#120B38' },
        { side: 1, z: 31.5, kicker: 'Edge Kit', title: 'ESP32-S3 NODE', metric: '₹29,000 / Unit', bg: '#D2F27D', ink: '#120B38' },
        { side: 1, z: 27, kicker: 'Verified', title: 'CARBON LEDGER', metric: 'SHA-256 Chain', bg: '#F6B6A5', ink: '#120B38' },
      ];
      posters.forEach((p) => {
        const pTex = createPosterTexture(p.kicker, p.title, p.metric, p.bg, p.ink);
        disposableTextures.push(pTex);
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(2.45, 2.95),
          new THREE.MeshBasicMaterial({ map: pTex })
        );
        mesh.position.set(p.side * 6.42, 1.98, p.z);
        mesh.rotation.y = p.side < 0 ? Math.PI / 2 : -Math.PI / 2;
        scene.add(mesh);
      });

      // Zone 4: Kinetic Molten-Heat Pouring Station on the right kerb (z = 14)
      const station = buildPouringEnergyStation();
      station.group.position.set(4.1, 0, 14.5);
      station.group.rotation.y = -Math.PI / 2;
      scene.add(station.group);
      pourStationStream = station.pourStream;
      pourStationFill = station.liquidFill;

      // Warm golden furnace glow spilling across the curb & wet cobblestones
      pourGlowLight = new THREE.PointLight(0xff9f38, 18, 15, 1.7);
      pourGlowLight.position.set(3.4, 1.9, 14.5);
      scene.add(pourGlowLight);

      // Rising warm amber steam drifting up from the molten-heat station
      spawnSteamStack(4.1, 2.25, 14.5, isSoftwareGl ? 5 : 9, 0xffe4b8, 4.6, 1.9, 0.28);

      // Iconic green-and-yellow Indian electric auto / industrial AGV shuttle cruising down lane
      agvAuto = buildElectricAgvAuto();
      agvAuto.position.set(-1.7, 0, 44);
      scene.add(agvAuto);

      autoHeadLight = new THREE.PointLight(0xfff1c2, 14, 14, 1.6);
      autoHeadLight.position.set(-1.7, 1.1, 41.2);
      scene.add(autoHeadLight);

      // Articulated walking engineer characters strolling along the street
      const engConfigs = [
        { x: -3.9, z: 50, dir: -1, speed: 1.5, jacket: 0xf6b6a5, hat: 0xf8ca48 },
        { x: 3.6, z: 46, dir: -1, speed: 1.25, jacket: 0xd2f27d, hat: 0xffffff },
        { x: -3.7, z: 34, dir: 1, speed: 1.1, jacket: 0xcba7f5, hat: 0xf8ca48 },
        { x: 3.8, z: 29, dir: -1, speed: 1.4, jacket: 0x38bdf8, hat: 0xf8ca48 },
        { x: -3.4, z: 22, dir: -1, speed: 1.0, jacket: 0xf8ca48, hat: 0x7b141a },
      ];
      engConfigs.forEach((ec, i) => {
        const rig = buildWalkingEngineer(ec.jacket, ec.hat, i * 1.3, ec.x, ec.z, ec.dir, ec.speed);
        scene.add(rig.group);
        walkingRigs.push(rig);
      });

      // Architectural raised cobblestone curbs + subtle warm lane edge strips
      const curbMat = new THREE.MeshStandardMaterial({ color: 0x2a1b5f, roughness: 0.85, metalness: 0.15 });
      const stripMat = new THREE.MeshBasicMaterial({ color: 0xf8ca48, transparent: true, opacity: 0.55 });
      [-5.65, 5.65].forEach((cx) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 72), curbMat);
        curb.position.set(cx, 0.12, 34);
        scene.add(curb);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 68), stripMat);
        strip.position.set(cx > 0 ? cx - 0.22 : cx + 0.22, 0.24, 34);
        scene.add(strip);
      });

      // Ornate streetlamps with volumetric additive golden light cones + warm pools
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e1345, metalness: 0.72, roughness: 0.35 });
      const globeMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
      const coneGeo = new THREE.ConeGeometry(2.6, 5.8, 16, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xf8ca48,
        transparent: true,
        opacity: 0.075,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      [50, 40, 30, 20].forEach((lz, idx) => {
        [-5.3, 5.3].forEach((lx) => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.6, 8), poleMat);
          pole.position.set(lx, 2.8, lz);
          scene.add(pole);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), poleMat);
          arm.position.set(lx > 0 ? lx - 0.4 : lx + 0.4, 5.5, lz);
          scene.add(arm);
          const gx = lx > 0 ? lx - 0.85 : lx + 0.85;
          const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), globeMat);
          globe.position.set(gx, 5.32, lz);
          scene.add(globe);
          const cone = new THREE.Mesh(coneGeo, coneMat);
          cone.position.set(gx, 2.45, lz);
          scene.add(cone);
        });
        if (idx % 2 === 0 || idx === 3) {
          const pLight = new THREE.PointLight(0xffcb66, 16, 22, 1.8);
          pLight.position.set(0, 5.1, lz);
          scene.add(pLight);
          warmPoolLights.push(pLight);
        }
      });

      // Floating golden thermal embers / dust motes drifting upward through corridor
      const emberCount = isSoftwareGl ? 90 : 220;
      const emberPositions = new Float32Array(emberCount * 3);
      emberBasePos = new Float32Array(emberCount * 3);
      for (let i = 0; i < emberCount; i++) {
        const ex = (Math.random() - 0.5) * 11.2;
        const ey = 0.6 + Math.random() * 6.8;
        const ez = 12 + Math.random() * 50;
        emberPositions[i * 3] = ex;
        emberPositions[i * 3 + 1] = ey;
        emberPositions[i * 3 + 2] = ez;
        emberBasePos[i * 3] = ex;
        emberBasePos[i * 3 + 1] = ey;
        emberBasePos[i * 3 + 2] = ez;
      }
      const emberGeo = new THREE.BufferGeometry();
      emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
      const emberCanvas = document.createElement('canvas');
      emberCanvas.width = 64;
      emberCanvas.height = 64;
      const emberCtx = emberCanvas.getContext('2d');
      if (emberCtx) {
        const grad = emberCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 245, 200, 1)');
        grad.addColorStop(0.28, 'rgba(255, 210, 96, 0.85)');
        grad.addColorStop(0.65, 'rgba(255, 160, 48, 0.25)');
        grad.addColorStop(1, 'rgba(255, 140, 20, 0)');
        emberCtx.fillStyle = grad;
        emberCtx.fillRect(0, 0, 64, 64);
      }
      const emberTex = new THREE.CanvasTexture(emberCanvas);
      disposableTextures.push(emberTex);
      const emberMat = new THREE.PointsMaterial({
        map: emberTex,
        color: 0xffe49e,
        size: 0.42,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      emberPoints = new THREE.Points(emberGeo, emberMat);
      scene.add(emberPoints);
    } else {
      // Standard twin mode gateway arch
      const arch = buildGatewayArch();
      arch.position.set(0, 0, 18.0);
      scene.add(arch);
    }

    // Distant perimeter industrial skyline silhouettes keeping intro corridor clear
    const skylineMat = new THREE.MeshStandardMaterial({ color: 0x120b38, roughness: 0.9, metalness: 0.15 });
    const skylineGeo = new THREE.BoxGeometry(1, 1, 1);
    const skyline = new THREE.InstancedMesh(skylineGeo, skylineMat, 28);
    let placedSkyline = 0;
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      const radius = 38 + (i % 4) * 5.5;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      if (tz > 10 && Math.abs(tx) < 34) continue;
      const h = 4 + ((i * 7) % 10);
      const w = 3 + ((i * 3) % 4);
      _dummy.position.set(tx, h / 2, tz);
      _dummy.scale.set(w, h, 3.2);
      _dummy.rotation.set(0, -angle, 0);
      _dummy.updateMatrix();
      skyline.setMatrixAt(placedSkyline++, _dummy.matrix);
    }
    skyline.count = placedSkyline;
    skyline.computeBoundingSphere();
    scene.add(skyline);

    // 5 Composite Industrial Plant Hubs at z <= 8
    const interactables: THREE.Object3D[] = [];
    const explodableMeshes: Array<{ mesh: THREE.Object3D; basePos: THREE.Vector3; offset: THREE.Vector3 }> = [];
    const heatmapRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; tempC: number }> = [];

    const registerExplodable = (root: THREE.Group) => {
      root.traverse((child) => {
        if (child.userData.explodeOffset instanceof THREE.Vector3) {
          explodableMeshes.push({
            mesh: child,
            basePos: child.position.clone(),
            offset: child.userData.explodeOffset.clone(),
          });
        }
      });
    };

    const nodeModels: Record<string, THREE.Group> = {};
    const forge = buildForgeBoilerPlant(shadowTex);
    forge.position.set(...TWIN_NODES[0].position);
    nodeModels[TWIN_NODES[0].id] = forge;

    const cement = buildCementSlagSilo(shadowTex);
    cement.position.set(...TWIN_NODES[1].position);
    nodeModels[TWIN_NODES[1].id] = cement;

    const zld = buildZldWaterHub(shadowTex, isSoftwareGl);
    zld.position.set(...TWIN_NODES[2].position);
    nodeModels[TWIN_NODES[2].id] = zld;

    const solar = buildSolarBiomassHub(shadowTex);
    solar.position.set(...TWIN_NODES[3].position);
    nodeModels[TWIN_NODES[3].id] = solar;

    const { group: hub, ringOuter, ringInner } = buildExchangeCoreHub(shadowTex);
    hub.position.set(...TWIN_NODES[4].position);
    nodeModels[TWIN_NODES[4].id] = hub;

    TWIN_NODES.forEach((node) => {
      const grp = nodeModels[node.id];
      if (!grp) return;
      grp.userData.nodeSpec = node;
      scene.add(grp);
      registerExplodable(grp);

      const heatColor = new THREE.Color(mapTempToHeatmapHex(node.temperatureC));
      const ringMat = new THREE.MeshBasicMaterial({
        color: heatColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringGeo = new THREE.RingGeometry(2.8, 4.4, 32);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(node.position[0], 0.08, node.position[2]);
      scene.add(ringMesh);
      heatmapRings.push({ mesh: ringMesh, mat: ringMat, tempC: node.temperatureC });

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 5.2, 4.8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.set(node.position[0], 2.6, node.position[2]);
      proxy.userData.nodeSpec = node;
      scene.add(proxy);
      interactables.push(proxy);
    });

    const pipeCurves: Array<{ curve: THREE.CatmullRomCurve3; color: number; tempC: number; mat: THREE.MeshStandardMaterial }> = [
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-8.2, 2.0, -3.2),
          new THREE.Vector3(-4.5, 2.6, -1.5),
          new THREE.Vector3(-1.2, 2.1, 0.8),
        ]),
        color: 0xf8ca48,
        tempC: 285,
        mat: new THREE.MeshStandardMaterial({ color: 0x352287, emissive: 0xf8ca48, emissiveIntensity: 0.4, metalness: 0.72, roughness: 0.35 }),
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(8.0, 2.8, -4.0),
          new THREE.Vector3(4.2, 3.1, -1.8),
          new THREE.Vector3(1.2, 2.3, 0.6),
        ]),
        color: 0xf6b6a5,
        tempC: 195,
        mat: new THREE.MeshStandardMaterial({ color: 0x352287, emissive: 0xf6b6a5, emissiveIntensity: 0.4, metalness: 0.72, roughness: 0.35 }),
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-7.4, 2.6, 6.2),
          new THREE.Vector3(-4.0, 2.0, 3.8),
          new THREE.Vector3(-1.2, 1.8, 1.4),
        ]),
        color: 0xd2f27d,
        tempC: 34,
        mat: new THREE.MeshStandardMaterial({ color: 0x352287, emissive: 0xd2f27d, emissiveIntensity: 0.4, metalness: 0.72, roughness: 0.35 }),
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(7.6, 2.4, 5.8),
          new THREE.Vector3(4.0, 2.3, 3.2),
          new THREE.Vector3(1.2, 2.0, 1.4),
        ]),
        color: 0xcba7f5,
        tempC: 42,
        mat: new THREE.MeshStandardMaterial({ color: 0x352287, emissive: 0xcba7f5, emissiveIntensity: 0.4, metalness: 0.72, roughness: 0.35 }),
      },
    ];

    pipeCurves.forEach(({ curve, mat }) => {
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.16, 10, false);
      scene.add(new THREE.Mesh(tubeGeo, mat));
    });

    const packetsPerPipe = 6;
    const totalPackets = pipeCurves.length * packetsPerPipe;
    const packetGeo = new THREE.SphereGeometry(0.22, 10, 10);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const packets = new THREE.InstancedMesh(packetGeo, packetMat, totalPackets);
    packets.frustumCulled = false;
    const colorTmp = new THREE.Color();
    pipeCurves.forEach((p, pIdx) => {
      colorTmp.setHex(p.color);
      for (let k = 0; k < packetsPerPipe; k++) {
        packets.setColorAt(pIdx * packetsPerPipe + k, colorTmp);
      }
    });
    if (packets.instanceColor) packets.instanceColor.needsUpdate = true;
    scene.add(packets);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let touchStartY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (modeRef.current !== 'twin') return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const spec = hits[0].object.userData.nodeSpec as TwinNodeSpec;
        if (spec) {
          setSelectedNode(spec);
          setSelectedSubId(null);
          focusNodeRef.current = spec;
          manualOrbitRef.current = false;
          autoTourRef.current = false;
          setAutoTour(false);
        }
      }
    };

    const advanceWalk = (delta: number) => {
      const next = Math.max(0, Math.min(1, walkProgressRef.current + delta));
      walkProgressRef.current = next;
      setWalkProgress(next);
      if (next >= 0.92) {
        setPortalRevealed(true);
      } else if (next < 0.85) {
        setPortalRevealed(false);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== 'intro') return;
      e.preventDefault();
      autoWalkRef.current = false;
      setAutoWalk(false);
      advanceWalk(e.deltaY * 0.00055);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (modeRef.current !== 'intro' || !e.touches[0]) return;
      touchStartY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (modeRef.current !== 'intro' || !e.touches[0]) return;
      const curY = e.touches[0].clientY;
      const dy = touchStartY - curY;
      touchStartY = curY;
      autoWalkRef.current = false;
      setAutoWalk(false);
      advanceWalk(dy * 0.0022);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modeRef.current !== 'intro') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        autoWalkRef.current = false;
        setAutoWalk(false);
        advanceWalk(0.05);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        autoWalkRef.current = false;
        setAutoWalk(false);
        advanceWalk(-0.05);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;
    let lastTourIdx = -1;
    let lastUiWalkEmit = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const applyLightingPreset = (preset: LightingPreset) => {
      if (preset === 'daylight') {
        skyDome.visible = false;
        scene.background = new THREE.Color(0xe4e0f5);
        (scene.fog as THREE.FogExp2).color.setHex(0xe4e0f5);
        (scene.fog as THREE.FogExp2).density = 0.011;
        keyLight.color.setHex(0xfff5e0);
        keyLight.intensity = 2.6;
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0x64748b);
        hemiLight.intensity = 1.05;
        corePoint.intensity = 10;
      } else if (preset === 'thermal') {
        skyDome.visible = false;
        scene.background = new THREE.Color(0x28080c);
        (scene.fog as THREE.FogExp2).color.setHex(0x28080c);
        (scene.fog as THREE.FogExp2).density = 0.022;
        keyLight.color.setHex(0xff7b29);
        keyLight.intensity = 2.1;
        hemiLight.color.setHex(0xf8ca48);
        hemiLight.groundColor.setHex(0x2a0f08);
        hemiLight.intensity = 0.65;
        corePoint.intensity = 30;
      } else {
        skyDome.visible = true;
        scene.background = new THREE.Color(0x160d44);
        (scene.fog as THREE.FogExp2).color.setHex(0x1d114e);
        (scene.fog as THREE.FogExp2).density = modeRef.current === 'intro' ? 0.0115 : 0.0155;
        keyLight.color.setHex(0xffe194);
        keyLight.intensity = 2.2;
        hemiLight.color.setHex(0xcba7f5);
        hemiLight.groundColor.setHex(0x1a104f);
        hemiLight.intensity = 0.95;
        corePoint.intensity = 22;
      }
    };

    let lastPreset: LightingPreset = 'twilight';

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.05, (nowMs - prevTimeMs) / 1000);
      prevTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;

      if (presetRef.current !== lastPreset) {
        lastPreset = presetRef.current;
        applyLightingPreset(lastPreset);
      }

      ringOuter.rotation.z = elapsed * 0.45;
      ringInner.rotation.y = -elapsed * 0.65;

      // Animate rising steam plumes across cooling towers & molten-heat station
      for (let i = 0; i < steamParticles.length; i++) {
        const sp = steamParticles[i];
        const age = (elapsed * sp.speed + sp.phase) % 1;
        sp.sprite.position.set(
          sp.originX + Math.sin(elapsed * 0.6 + sp.phase * 6) * sp.driftX * age + age * 0.9,
          sp.originY + age * sp.riseHeight,
          sp.originZ + Math.cos(elapsed * 0.5 + sp.phase * 5) * 0.35 * age
        );
        const s = sp.baseScale * (0.48 + age * 1.15);
        sp.sprite.scale.set(s, s, 1);
        (sp.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(age * Math.PI) * 0.32;
      }

      // Animate deep Mood Indigo street actors (walking engineers, auto/AGV shuttle, pouring station)
      if (modeRef.current === 'intro') {
        if (starPoints) {
          (starPoints.material as THREE.PointsMaterial).opacity = 0.72 + Math.sin(elapsed * 1.1) * 0.14;
        }

        for (let i = 0; i < walkingRigs.length; i++) {
          const rig = walkingRigs[i];
          const swing = Math.sin(elapsed * 5.2 + rig.phase) * 0.36;
          rig.legL.rotation.x = swing;
          rig.legR.rotation.x = -swing;
          rig.armL.rotation.x = -swing * 0.8;
          rig.armR.rotation.x = swing * 0.8;
          const span = 28;
          const offsetZ = ((elapsed * rig.speed * rig.dir) % span + span) % span;
          rig.group.position.z = 22 + ((rig.baseZ - 22 + offsetZ) % span);
        }

        if (agvAuto) {
          const laneZ = 52 - ((elapsed * 4.2) % 34);
          agvAuto.position.z = laneZ;
          agvAuto.position.y = Math.abs(Math.sin(elapsed * 14)) * 0.03;
          if (autoHeadLight) {
            autoHeadLight.position.set(agvAuto.position.x, 1.15, laneZ - 2.6);
          }
        }

        if (pourStationStream && pourStationFill) {
          pourStationStream.scale.x = 0.88 + Math.sin(elapsed * 12) * 0.22;
          pourStationStream.scale.z = 0.88 + Math.cos(elapsed * 12) * 0.22;
          const fillLvl = 0.55 + ((elapsed * 0.22) % 0.65);
          pourStationFill.scale.y = fillLvl;
        }

        if (pourGlowLight) {
          pourGlowLight.intensity = 16 + Math.sin(elapsed * 6.5) * 3.0;
        }

        // Gentle floating ember drift + warm lamp flicker
        if (emberPoints && emberBasePos) {
          const posAttr = emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const count = arr.length / 3;
          for (let i = 0; i < count; i++) {
            const idx3 = i * 3;
            const driftY = (elapsed * (0.45 + (i % 5) * 0.12) + i * 0.37) % 6.8;
            arr[idx3] = emberBasePos[idx3] + Math.sin(elapsed * 0.9 + i) * 0.25;
            arr[idx3 + 1] = 0.5 + driftY;
            arr[idx3 + 2] = emberBasePos[idx3 + 2];
          }
          posAttr.needsUpdate = true;
        }
        for (let i = 0; i < warmPoolLights.length; i++) {
          warmPoolLights[i].intensity = 15 + Math.sin(elapsed * 3.1 + i * 1.7) * 1.8;
        }

        // Always-on automatic cinematic walk-in (~10.5 seconds down corridor into golden portal)
        if (walkProgressRef.current < 1) {
          const next = Math.min(1, walkProgressRef.current + dt * 0.095);
          walkProgressRef.current = next;
          if (nowMs - lastUiWalkEmit > 60 || next >= 0.96) {
            lastUiWalkEmit = nowMs;
            setWalkProgress(next);
            if (next >= 0.96) {
              setPortalRevealed(true);
            }
          }
        }
      }

      // Heatmap rings pulse smoothly when Thermal Heatmap mode is toggled on
      const hm = heatmapRef.current;
      for (let i = 0; i < heatmapRings.length; i++) {
        const entry = heatmapRings[i];
        const targetOp = hm ? 0.34 + Math.sin(elapsed * 2.5 + i) * 0.08 : 0;
        entry.mat.opacity = THREE.MathUtils.damp(entry.mat.opacity, targetOp, 5, dt);
        const s = hm ? 1.0 + Math.sin(elapsed * 1.8 + i * 0.8) * 0.06 : 0.9;
        entry.mesh.scale.set(s, s, 1);
      }

      const targetExplode = explodeRef.current;
      for (let i = 0; i < explodableMeshes.length; i++) {
        const entry = explodableMeshes[i];
        _vec3.copy(entry.basePos).addScaledVector(entry.offset, targetExplode);
        entry.mesh.position.x = THREE.MathUtils.damp(entry.mesh.position.x, _vec3.x, 6, dt);
        entry.mesh.position.y = THREE.MathUtils.damp(entry.mesh.position.y, _vec3.y, 6, dt);
        entry.mesh.position.z = THREE.MathUtils.damp(entry.mesh.position.z, _vec3.z, 6, dt);
      }

      // Contract-linked pipe flow packets + thermal heatmap recoloring
      let pi = 0;
      const flags = activePipeFlagsRef.current;
      for (let c = 0; c < pipeCurves.length; c++) {
        const { curve, mat, tempC, color } = pipeCurves[c];
        const isActive = flags[c] ?? true;
        if (hm) {
          mat.emissive.set(mapTempToHeatmapHex(tempC));
          mat.emissiveIntensity = isActive ? 0.95 : 0.25;
        } else {
          mat.emissive.setHex(color);
          mat.emissiveIntensity = isActive ? 0.55 : 0.08;
        }

        const speed = isActive ? 0.28 : 0.04;
        for (let k = 0; k < packetsPerPipe; k++) {
          const t = (elapsed * speed + k / packetsPerPipe + c * 0.17) % 1;
          curve.getPointAt(t, _vec3);
          _dummy.position.copy(_vec3);
          const pulse = isActive ? 0.88 + Math.sin(elapsed * 4 + pi) * 0.2 : 0.36;
          _dummy.scale.setScalar(pulse);
          _dummy.updateMatrix();
          packets.setMatrixAt(pi, _dummy.matrix);
          pi++;
        }
      }
      packets.instanceMatrix.needsUpdate = true;

      if (modeRef.current === 'intro') {
        controls.enabled = false;
        const p = walkProgressRef.current;
        // Smoothstep cinematic camera easing down the grand street corridor
        const e = p * p * (3 - 2 * p);
        const z = THREE.MathUtils.lerp(66.5, 11.2, e);
        const walkCadence = Math.sin(elapsed * 5.2) * 0.045 + Math.sin(elapsed * 1.3) * 0.07;
        const y = THREE.MathUtils.lerp(4.0, 2.95, e) + walkCadence;
        const x = Math.sin(e * Math.PI * 2.0) * 0.72 * (1 - e * 0.5);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, z, 5.5, dt);
        // Subtle gaze pan toward the glowing molten-heat station near the end of the corridor
        const lookX = x * 0.3 + (e > 0.65 ? THREE.MathUtils.lerp(0, 1.35, (e - 0.65) / 0.35) : 0);
        const lookY = THREE.MathUtils.lerp(3.55, 2.25, e) + (e < 0.28 ? Math.sin(e / 0.28 * Math.PI) * 0.5 : 0);
        camera.lookAt(lookX, lookY, z - 16);
      } else {
        controls.enabled = true;
        if (autoTourRef.current) {
          const idx = Math.floor(elapsed / 5.5) % TWIN_NODES.length;
          if (idx !== lastTourIdx) {
            lastTourIdx = idx;
            setSelectedNode(TWIN_NODES[idx]);
          }
          const fn = TWIN_NODES[idx];
          const orbitAng = elapsed * 0.25;
          _targetLook.set(fn.position[0], 2.0, fn.position[2]);
          _targetPos.set(
            fn.position[0] + Math.cos(orbitAng) * 12.5,
            8.2,
            fn.position[2] + Math.sin(orbitAng) * 12.5
          );
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.0, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.0, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.0, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 3.0, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 3.0, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 3.0, dt);
        } else if (focusNodeRef.current && !manualOrbitRef.current) {
          const fn = focusNodeRef.current;
          _targetLook.set(fn.position[0], 2.0, fn.position[2]);
          _targetPos.set(fn.position[0] + 10.5, 8.2, fn.position[2] + 11.5);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 4.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 4.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 4.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 4.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 4.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 4.5, dt);
        }
        controls.update();

        const cw = container.clientWidth || window.innerWidth;
        const ch = container.clientHeight || window.innerHeight;
        for (let i = 0; i < TWIN_NODES.length; i++) {
          const node = TWIN_NODES[i];
          const el = labelElsRef.current[node.id];
          if (!el) continue;
          _vec3.set(node.position[0], 5.6, node.position[2]).project(camera);
          const visible = _vec3.z < 1 && _vec3.z > -1 && _vec3.x >= -0.95 && _vec3.x <= 0.95 && _vec3.y >= -0.85 && _vec3.y <= 0.9;
          if (!visible) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            const sx = (_vec3.x * 0.5 + 0.5) * cw;
            const sy = (-_vec3.y * 0.5 + 0.5) * ch;
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      envTarget.dispose();
      disposableTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleResetView = () => {
    setAutoTour(false);
    autoTourRef.current = false;
    focusNodeRef.current = TWIN_NODES[4];
    manualOrbitRef.current = false;
    setSelectedNode(TWIN_NODES[4]);
    setSelectedSubId(null);
    setExplodeValue(0);
  };

  const currentZoneLabel =
    [...INTRO_ZONES].reverse().find((z) => walkProgress >= z.at)?.label ?? 'Gateway Arch';

  if (webglUnavailable) {
    return (
      <div className={`relative flex items-center justify-center mood-mandala-bg text-[#FFF8E7] ${className}`}>
        <div className="max-w-md text-center px-6">
          <h3 className="font-poster text-3xl text-[#F8CA48]">SYMBIOGRID</h3>
          <p className="mt-2 text-sm text-[#FDE9B6]">
            WebGL is unavailable in this browser context. Step straight into the SymbioGrid industrial exchange workspace.
          </p>
          {mode === 'intro' && (
            <button
              type="button"
              onClick={() => (onOpenAuth ? onOpenAuth() : onEnterWorkspace?.())}
              className="mt-5 px-6 py-3 text-sm font-bold rounded-full bg-[#F8CA48] text-[#120B38] mood-ticket-shadow"
            >
              Enter SymbioGrid →
            </button>
          )}
        </div>
      </div>
    );
  }

  const liveNodeReading = selectedNode ? telemetryByNode.get(selectedNode.id) : undefined;
  const activeSub = selectedNode?.subComponents?.find((s) => s.id === selectedSubId) || null;

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#1A104F] ${className}`}
      data-testid="digital-twin-canvas-wrap"
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected Floating 3D Node Telemetry Tags */}
      {mode === 'twin' && showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden hidden sm:block">
          {TWIN_NODES.map((node) => {
            const live = telemetryByNode.get(node.id);
            const temp = live ? live.temperatureC : node.temperatureC;
            const isSel = selectedNode?.id === node.id;
            const tempColor = mapTempToHeatmapHex(temp);
            return (
              <button
                key={node.id}
                ref={(el) => {
                  labelElsRef.current[node.id] = el;
                }}
                type="button"
                onClick={() => {
                  setSelectedNode(node);
                  setSelectedSubId(null);
                  focusNodeRef.current = node;
                  manualOrbitRef.current = false;
                  setAutoTour(false);
                }}
                style={{ opacity: 0, willChange: 'transform, opacity' }}
                className={`absolute top-0 left-0 px-2.5 py-1 rounded-md border text-[11px] font-bold whitespace-nowrap transition-colors ${
                  isSel
                    ? 'bg-[#120B38]/95 border-[#F8CA48] text-[#FFF8E7]'
                    : 'bg-[#1A104F]/92 border-[#F8CA48]/40 text-[#FDE9B6] hover:border-[#F8CA48]'
                }`}
              >
                <span className="mr-1.5">{node.name.split(' ')[0]}</span>
                <span className="font-mono tabular-nums" style={{ color: tempColor }}>
                  {temp}°C
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* INTRO WALK-IN OVERLAY (PURE AUTOMATIC CINEMATIC REPLAY)           */}
      {/* ================================================================= */}
      {mode === 'intro' && !portalRevealed && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-7">
          {/* Luminous golden iris transition flash as camera reaches portal */}
          <div
            className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#F8CA48]/95 via-[#FDE9B6]/65 to-transparent transition-opacity duration-200"
            style={{ opacity: walkProgress > 0.8 ? Math.min(1, (walkProgress - 0.8) / 0.16) : 0 }}
          />

          {/* Top minimalist badge + quiet Skip pill */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="rounded-xl bg-[#120B38]/82 border-2 border-[#F8CA48]/90 px-4 py-2 mood-comic-card">
              <div className="font-poster text-xl sm:text-2xl text-[#F8CA48] leading-none">
                SYMBIOGRID
              </div>
              <div className="text-[11px] font-semibold text-[#FDE9B6] mt-0.5">
                {currentZoneLabel}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPortalRevealed(true)}
              className="pointer-events-auto px-4 py-1.5 text-xs font-extrabold rounded-full bg-[#120B38]/80 border border-[#F8CA48]/70 text-[#FDE9B6] hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors whitespace-nowrap shrink-0"
            >
              Skip →
            </button>
          </div>

          {/* Pure cinematic zone caption only — zero pause/resume/scrubber */}
          <div className="relative z-10 flex flex-col items-center gap-2 pb-2">
            <div className="font-poster text-base sm:text-xl tracking-[0.14em] text-[#FFF8E7] drop-shadow-[0_3px_0_#120B38] opacity-90">
              {currentZoneLabel.toUpperCase()}
            </div>
            <div className="w-44 h-[3px] rounded-full bg-[#FFF8E7]/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#F8CA48] via-[#FFE17D] to-[#D2F27D] transition-all duration-100"
                style={{ width: `${Math.round(walkProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ZONE 5: ORNATE GOLDEN WAVY MIRROR PORTAL REVEAL (Exact Mood Indigo 00:17-00:18 beat) */}
      {mode === 'intro' && portalRevealed && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-between mood-mandala-bg p-5 sm:p-8 overflow-y-auto"
          role="region"
          aria-label="SymbioGrid Golden Portal"
        >
          {/* Rotating Mandala Aura */}
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden opacity-25">
            <svg viewBox="0 0 500 500" className="w-[620px] h-[620px] animate-mandala" fill="none" aria-hidden="true">
              <circle cx="250" cy="250" r="230" stroke="#F8CA48" strokeWidth="2" strokeDasharray="12 10" />
              <circle cx="250" cy="250" r="185" stroke="#CBA7F5" strokeWidth="1.5" />
              <circle cx="250" cy="250" r="140" stroke="#FDE9B6" strokeWidth="1.5" strokeDasharray="6 8" />
              <path d="M250 10 L290 210 L490 250 L290 290 L250 490 L210 290 L10 250 L210 210 Z" stroke="#F8CA48" strokeWidth="1.8" />
            </svg>
          </div>

          {/* Top Bar inside Portal matching Mood Indigo */}
          <div className="relative z-10 w-full max-w-5xl flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setPortalRevealed(false);
                walkProgressRef.current = 0;
                setWalkProgress(0);
                setAutoWalk(true);
                autoWalkRef.current = true;
              }}
              className="px-4 py-2 rounded-full bg-[#27186A] border border-[#F8CA48]/50 text-xs font-bold text-[#FDE9B6] hover:border-[#F8CA48]"
            >
              ↺ Replay Walk-In
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onQuickNavigate?.('schedule');
                  onEnterWorkspace?.();
                }}
                className="px-4 py-2 rounded-full bg-[#FDE9B6] text-[#120B38] text-xs font-extrabold hover:bg-[#F8CA48] whitespace-nowrap"
              >
                LIVE OPS
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickNavigate?.('exchange');
                  onEnterWorkspace?.();
                }}
                className="px-4 py-2 rounded-full bg-[#FDE9B6] text-[#120B38] text-xs font-extrabold hover:bg-[#F8CA48] whitespace-nowrap"
              >
                STREAMS
              </button>
              <button
                type="button"
                onClick={() => {
                  onEnterWorkspace?.();
                  onOpenTips?.();
                }}
                aria-label="Open quick tips"
                className="w-9 h-9 rounded-full bg-[#F8CA48] text-[#120B38] flex items-center justify-center font-bold hover:bg-[#FFD966]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Ornate Golden Wavy Mirror Frame + Stylized Engineer Bust */}
          <div className="relative z-10 flex flex-col items-center my-4">
            <div className="relative p-3 sm:p-4 rounded-[44%] bg-gradient-to-b from-[#FFE17D] via-[#F8CA48] to-[#C97B12] shadow-[0_0_55px_rgba(248,202,72,0.45)] animate-float-gentle">
              <div className="w-56 h-72 sm:w-64 sm:h-80 rounded-[44%] bg-gradient-to-b from-[#352287] via-[#1A104F] to-[#120B38] border-4 border-[#120B38] flex flex-col items-center justify-center overflow-hidden relative">
                {/* Circular Seal Crest */}
                <div className="text-[10px] font-bold tracking-[0.2em] text-[#F8CA48] mb-2">
                  SYMBIOGRID PLATFORM
                </div>
                <svg width="150" height="175" viewBox="0 0 150 175" fill="none" aria-label="SymbioGrid Engineer Avatar">
                  {/* Radiating aura */}
                  <circle cx="75" cy="72" r="56" fill="#F8CA48" fillOpacity="0.14" />
                  <circle cx="75" cy="72" r="42" stroke="#CBA7F5" strokeWidth="1.5" strokeDasharray="5 5" />
                  {/* Shoulders / High-vis engineer jacket */}
                  <path d="M22 175 C22 132 46 116 75 116 C104 116 128 132 128 175 Z" fill="#D2F27D" stroke="#120B38" strokeWidth="4" />
                  <path d="M58 118 L75 152 L92 118" fill="#1A104F" stroke="#120B38" strokeWidth="3" />
                  {/* Reflective vest stripes */}
                  <rect x="44" y="136" width="10" height="39" fill="#F8CA48" />
                  <rect x="96" y="136" width="10" height="39" fill="#F8CA48" />
                  {/* Neck & Face */}
                  <rect x="65" y="98" width="20" height="22" rx="6" fill="#E3A87E" stroke="#120B38" strokeWidth="3" />
                  <ellipse cx="75" cy="78" rx="28" ry="32" fill="#E3A87E" stroke="#120B38" strokeWidth="3.5" />
                  {/* AR Safety Visor Glasses */}
                  <rect x="52" y="68" width="46" height="16" rx="7" fill="#120B38" stroke="#38BDF8" strokeWidth="2.5" />
                  <line x1="60" y1="74" x2="72" y2="74" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
                  {/* Smile */}
                  <path d="M66 93 Q75 100 84 93" stroke="#120B38" strokeWidth="3" strokeLinecap="round" fill="none" />
                  {/* Iconic Golden Hard-Hat Helmet */}
                  <path d="M41 64 C41 36 56 26 75 26 C94 26 109 36 109 64 Z" fill="#F8CA48" stroke="#120B38" strokeWidth="4" />
                  <rect x="35" y="60" width="80" height="9" rx="4.5" fill="#FDE9B6" stroke="#120B38" strokeWidth="3" />
                  <rect x="69" y="24" width="12" height="32" rx="4" fill="#FFF8E7" stroke="#120B38" strokeWidth="2.5" />
                </svg>
                <div className="font-poster text-xl text-[#F8CA48] tracking-wider -mt-1">
                  SYMBIOGRID
                </div>
              </div>
            </div>

            {/* Tan Ticket Banner */}
            <div className="mt-5 px-6 py-2 bg-[#FDE9B6] text-[#120B38] font-poster text-lg sm:text-xl tracking-wider mood-ticket-clip mood-comic-card">
              STEP BACK INTO THE GRID
            </div>

            {/* Crimson Torn Ticket REGISTER / SIGN IN CTA + Direct Enter */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onEnterWorkspace?.();
                  onOpenAuth?.();
                }}
                className="px-9 py-3.5 bg-[#7B141A] hover:bg-[#9E1F27] text-[#F8CA48] border-2 border-[#F8CA48] font-poster text-xl tracking-widest mood-ticket-clip mood-ticket-shadow transition-transform hover:-translate-y-0.5"
              >
                REGISTER / SIGN IN
              </button>
              <button
                type="button"
                onClick={() => onEnterWorkspace?.()}
                className="px-6 py-3.5 rounded-full bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] text-sm font-extrabold mood-ticket-shadow transition-transform hover:-translate-y-0.5"
              >
                Explore Dashboard →
              </button>
            </div>
          </div>

          {/* Bottom Seal Strip */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-[#FDE9B6]/90">
            <span>CEA v22.0: 0.675 kg CO₂/kWh</span>
            <span>·</span>
            <span>India WHR Potential: 83 Mtoe/yr</span>
            <span>·</span>
            <span>Verified Carbon Ledger</span>
          </div>
        </div>
      )}

      {/* DIGITAL TWIN HUD */}
      {mode === 'twin' && (
        <>
          {selectedNode && (
            <div className="pointer-events-auto absolute top-4 left-4 w-[calc(100vw-2rem)] max-w-xs sm:max-w-sm rounded-xl bg-[#120B38]/94 border-2 border-[#F8CA48]/70 p-4 text-[#FFF8E7] mood-comic-card">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-[#F8CA48]">{selectedNode.sector}</span>
                <span
                  className="text-xs font-mono tabular-nums font-semibold"
                  style={{ color: mapTempToHeatmapHex(liveNodeReading?.temperatureC ?? selectedNode.temperatureC) }}
                >
                  {liveNodeReading ? liveNodeReading.temperatureC : selectedNode.temperatureC} °C
                  {liveNodeReading ? ` · ${liveNodeReading.status}` : ''}
                </span>
              </div>
              <h3 className="mt-1 text-base font-bold">{selectedNode.name}</h3>
              <p className="mt-1 text-xs text-[#FDE9B6]">
                {selectedNode.outputLabel} · {selectedNode.flowLabel}
              </p>

              {selectedNode.subComponents && selectedNode.subComponents.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[#F8CA48]/20 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#CBA7F5]">Inspect Sub-Components</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.subComponents.map((sub) => {
                      const active = selectedSubId === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedSubId(active ? null : sub.id)}
                          className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors ${
                            active
                              ? 'bg-[#F8CA48] border-[#F8CA48] text-[#120B38]'
                              : 'bg-[#27186A] border-[#F8CA48]/25 text-[#FFF8E7] hover:border-[#F8CA48]'
                          }`}
                        >
                          {sub.label.replace(/^\d+(\.\d+)?\s*(bar|MWp|kW|°C)?\s*/i, '').split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                  {activeSub && (
                    <div className="mt-1.5 rounded-md bg-[#1A104F] border border-[#F8CA48]/30 px-2.5 py-2 text-[11px] flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#FFF8E7]">{activeSub.label}</div>
                        <div className="text-[#FDE9B6]/80">{activeSub.spec}</div>
                      </div>
                      <span className="font-mono text-[#D2F27D] whitespace-nowrap">{activeSub.metric}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 pt-2.5 border-t border-[#F8CA48]/20 flex items-center justify-between gap-3 text-xs">
                <span className="font-mono text-[#D2F27D] tabular-nums">
                  {selectedNode.co2PotentialTonnes.toLocaleString('en-IN')} tCO₂e/yr
                </span>
                {onSelectStreamForExchange && (
                  <button
                    type="button"
                    onClick={() => onSelectStreamForExchange(selectedNode.streamType)}
                    className="font-bold text-[#F8CA48] hover:underline whitespace-nowrap"
                  >
                    View matches →
                  </button>
                )}
              </div>
            </div>
          )}

          {heatmapOn && (
            <div className="pointer-events-auto absolute top-4 right-4 rounded-lg bg-[#120B38]/92 border border-[#F8CA48]/50 px-3 py-2 text-[11px] text-[#FDE9B6] hidden sm:block">
              <div className="font-bold text-[#F8CA48] mb-1">Thermal Heatmap</div>
              <div
                className="w-36 h-2 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #38bdf8 0%, #22c55e 30%, #f8ca48 55%, #f97316 78%, #ef4444 100%)',
                }}
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-[#FDE9B6]/80 tabular-nums">
                <span>30°C</span>
                <span>150°C</span>
                <span>300°C</span>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-4 left-0 right-0 flex flex-col items-center px-3">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-expanded={!dockCollapsed}
              className="pointer-events-auto mb-1.5 flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full bg-[#120B38]/95 border border-[#F8CA48]/60 text-[#F8CA48] hover:bg-[#27186A] transition-colors"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {dockCollapsed ? 'Show Controls' : 'Hide Controls'}
            </button>

            {!dockCollapsed && (
              <div className="pointer-events-auto w-full max-w-[1040px] rounded-xl bg-[#120B38]/95 border-2 border-[#F8CA48]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                  <Compass className="w-4 h-4 text-[#F8CA48] shrink-0 mr-0.5" />
                  {TWIN_NODES.map((node) => {
                    const active = selectedNode?.id === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => {
                          setSelectedNode(node);
                          setSelectedSubId(null);
                          focusNodeRef.current = node;
                          manualOrbitRef.current = false;
                          setAutoTour(false);
                        }}
                        className={`px-2.5 py-1.5 text-xs font-bold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-[#F8CA48] text-[#120B38]'
                            : 'bg-[#27186A] text-[#FFF8E7] hover:bg-[#352287]'
                        }`}
                      >
                        {node.name.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>

                <label className="flex items-center gap-2 text-xs text-[#FDE9B6] whitespace-nowrap">
                  <Layers className="w-4 h-4 text-[#F8CA48]" />
                  <span>Explode</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explodeValue}
                    onChange={(e) => setExplodeValue(Number(e.target.value))}
                    aria-label="Exploded view separation"
                    className="w-20 accent-[#F8CA48]"
                  />
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHeatmapOn((v) => !v)}
                    aria-pressed={heatmapOn}
                    className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-md border transition-colors ${
                      heatmapOn
                        ? 'bg-[#7B141A] border-[#F8CA48] text-[#F8CA48]'
                        : 'bg-[#27186A] border-[#F8CA48]/30 text-[#FFF8E7]'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Heatmap</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLabels((v) => !v)}
                    aria-pressed={showLabels}
                    aria-label="Toggle floating node labels"
                    className={`p-2 rounded-md border transition-colors ${
                      showLabels
                        ? 'bg-[#F8CA48]/20 border-[#F8CA48] text-[#F8CA48]'
                        : 'bg-[#27186A] border-white/15 text-[#FDE9B6]/60'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoTour((v) => !v)}
                    aria-pressed={autoTour}
                    className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-md border transition-colors ${
                      autoTour
                        ? 'bg-[#D2F27D] border-[#D2F27D] text-[#120B38]'
                        : 'bg-[#27186A] border-[#F8CA48]/30 text-[#FFF8E7]'
                    }`}
                  >
                    {autoTour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{autoTour ? 'Pause' : 'Tour'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setLightingPreset('twilight')}
                    aria-label="Twilight lighting preset"
                    className={`p-2 rounded-md border ${
                      lightingPreset === 'twilight'
                        ? 'bg-[#F8CA48] border-[#F8CA48] text-[#120B38]'
                        : 'bg-[#27186A] border-white/15 text-[#FDE9B6]'
                    }`}
                  >
                    <Sunset className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightingPreset('daylight')}
                    aria-label="Daylight lighting preset"
                    className={`p-2 rounded-md border ${
                      lightingPreset === 'daylight'
                        ? 'bg-[#F8CA48] border-[#F8CA48] text-[#120B38]'
                        : 'bg-[#27186A] border-white/15 text-[#FDE9B6]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightingPreset('thermal')}
                    aria-label="Thermal audit lighting preset"
                    className={`p-2 rounded-md border ${
                      lightingPreset === 'thermal'
                        ? 'bg-[#F8CA48] border-[#F8CA48] text-[#120B38]'
                        : 'bg-[#27186A] border-white/15 text-[#FDE9B6]'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetView}
                    aria-label="Reset camera view"
                    className="p-2 rounded-md bg-[#27186A] border border-white/15 text-[#FFF8E7] hover:border-[#F8CA48]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
