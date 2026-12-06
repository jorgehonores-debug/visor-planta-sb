import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const PATHS = {
  config: './datos/config.json',
  glb: './modelo/planta_sb.glb',
  glbEnc: './modelo/planta_sb.glb.enc',
  equipos: './datos/equipos_sb.json',
  equiposEnc: './datos/equipos_sb.json.enc',
  electrico: './datos/electrico_sb.json',
  electricoEnc: './datos/electrico_sb.json.enc',
  hdri: './assets/entorno.hdr',
  draco: 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'
};

const SESSION_KEY_STORAGE = 'sb3d_k';

const WALK_BOUNDS = {
  eyeY: 1.7,
  minX: -11.5,
  maxX: 108.5,
  minZ: -42.8,
  maxZ: -0.4,
  speedWalk: 4.5,
  speedRun: 9.5
};

const CAMERAS = [
  { id: 'CAM_GENERAL', label: 'General', pos: [18.0, 64.0, 42.0], target: [60.0, 2.0, -21.0] },
  { id: 'CAM_PLANTA', label: 'Planta', pos: [54.5, 140.0, -21.55], target: [54.5, 0.0, -21.6] },
  { id: 'CAM_LINDNER', label: 'Lindner', pos: [58.0, 15.0, 9.0], target: [50.0, 2.5, -13.5] },
  { id: 'CAM_ELEVACION', label: 'Elevación', pos: [50.0, 17.0, 6.0], target: [50.0, 2.0, -14.0] },
  { id: 'CAM_EREMA', label: 'EREMA', pos: [82.0, 15.0, -39.0], target: [58.0, 1.5, -24.5] },
  { id: 'CAM_MAXISACA', label: 'Maxisacas', pos: [75.5, 8.0, -16.0], target: [66.5, 0.8, -24.6] },
  { id: 'CAM_IWAT', label: 'IWAT', pos: [95.0, 11.5, -4.0], target: [79.6, 2.4, -14.4] },
  { id: 'CAM_ALMACEN', label: 'Almacén', pos: [55.0, 15.0, -10.0], target: [55.0, 1.5, -38.0] },
  { id: 'CAM_PATIO_OESTE', label: 'Patio Oeste', pos: [-30.0, 12.0, -36.0], target: [-6.0, 1.6, -24.0] },
  { id: 'CAM_FOSA_100', label: 'Fosa cinta 100', pos: [22.5, 6.5, -5.5], target: [30.9, -0.5, -13.55] }
];

const LAYER_DEFS = [
  { id: 'muros', label: 'Muros y estructura', defaultOn: true },
  { id: 'losa', label: 'Losa y zonas', defaultOn: true },
  { id: 'lindner', label: 'Lindner', defaultOn: true },
  { id: 'erema', label: 'EREMA', defaultOn: true },
  { id: 'iwat', label: 'IWAT', defaultOn: true },
  { id: 'piping', label: 'Piping', defaultOn: true },
  { id: 'electrico', label: 'Eléctrico', defaultOn: true },
  { id: 'etiquetas', label: 'Etiquetas de texto', defaultOn: true }
];

const EXCLUDED_PICK_CODES = new Set(['NAVE', 'PATIO-S', 'FLUJO', 'LUCES', 'CAMARAS']);

const EREMA_MAP = {
  ERE01: 'E-BC1',
  ERE02: 'E-PCU',
  ERE03: 'E-EXT',
  ERE04: 'E-LF',
  ERE05: 'E-VAC',
  ERE06: 'E-MP',
  ERE07: 'E-LF',
  ERE08: 'E-HG',
  ERE09: 'E-WPS',
  ERE10: 'E-GZ'
};

const IWAT_TAGS = new Set([
  '1B1', '1M2', '1M4', '2M1', '2M4', '5B1', '5M1', '5M2',
  '6B1', '7M1', '7M4', '8B1', '8C2', '3C1', '3C2'
]);

const QUALITY_PRESETS = {
  low: { dprCap: 1.0, shadows: false, envIntensity: 0.75, ssaoRadius: 2.5 },
  medium: { dprCap: 1.5, shadows: false, envIntensity: 1.0, ssaoRadius: 4.0 },
  high: { dprCap: 1.5, shadows: true, shadowSize: 2048, envIntensity: 1.15, ssaoRadius: 5.5 }
};

// DOM references
const dom = {
  canvas: document.getElementById('viewport'),
  crosshair: document.getElementById('crosshair'),
  walkHint: document.getElementById('walk-hint'),
  btnMode: document.getElementById('btn-mode'),
  btnModeLabel: document.getElementById('btn-mode-label'),
  selectQuality: document.getElementById('select-quality'),
  chkSsao: document.getElementById('chk-ssao'),
  btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
  sidebarLeft: document.getElementById('sidebar-left'),
  cameraGrid: document.getElementById('camera-grid'),
  layerList: document.getElementById('layer-list'),
  btnLayersAll: document.getElementById('btn-layers-all'),
  btnLayersNone: document.getElementById('btn-layers-none'),
  panelEquipment: document.getElementById('panel-equipment'),
  eqCode: document.getElementById('eq-code'),
  eqName: document.getElementById('eq-name'),
  eqBody: document.getElementById('eq-body'),
  btnCloseEq: document.getElementById('btn-close-eq'),
  hudFps: document.getElementById('hud-fps'),
  hudLoad: document.getElementById('hud-load'),
  loaderOverlay: document.getElementById('loader-overlay'),
  loaderStatus: document.getElementById('loader-status'),
  progressTrack: document.getElementById('progress-track'),
  progressFill: document.getElementById('progress-fill'),
  progressPct: document.getElementById('progress-pct'),
  progressMb: document.getElementById('progress-mb'),
  webglError: document.getElementById('webgl-error'),
  authOverlay: document.getElementById('auth-overlay'),
  authForm: document.getElementById('auth-form'),
  authPassword: document.getElementById('auth-password'),
  authError: document.getElementById('auth-error'),
  authSubmit: document.getElementById('auth-submit')
};

function showFatalError(message) {
  dom.loaderStatus.textContent = 'No se pudo iniciar el visor 3D';
  dom.webglError.textContent = message;
  dom.webglError.classList.remove('hidden');
}

function checkWebGL2() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    return Boolean(gl);
  } catch {
    return false;
  }
}

function extractRootCode(name) {
  if (!name || !name.startsWith('SB_')) return null;
  const rest = name.slice(3);
  const idx = rest.indexOf('_');
  return idx === -1 ? rest : rest.slice(0, idx);
}

function isLabelNode(name, parentCode = null) {
  if (!name) return false;
  if (parentCode && name.startsWith(parentCode)) {
    let sub = name.slice(parentCode.length);
    if (sub.startsWith('.')) sub = sub.slice(1);
    if (/^(etq(\.?\d+)?|rotulo($|_)|etiqueta_col_|txt_)/i.test(sub)) return true;
  }
  return (
    /(\.etq(\.\d+)?$|\.rotulo($|_))/i.test(name) ||
    /^NAVE\.?(etiqueta_col_|txt_)/i.test(name)
  );
}

function classifyLayerForRoot(code) {
  if (!code) return null;
  if (code === 'PATIO-S' || code.startsWith('ALM-')) return 'losa';
  if (/^\d{3}$/.test(code)) {
    const n = Number(code);
    if (n >= 100 && n <= 420) return 'lindner';
  }
  if (/^ERE\d{2}$/.test(code) || code === 'MAXI1' || code === 'MAXI2') return 'erema';
  if (
    code === '0LAS1' ||
    code === '0M1' ||
    code === '0M2' ||
    code === 'IWAT' ||
    code === 'IWAT-SERV' ||
    code === 'IWAT-TUB' ||
    /^[1-8][A-Z0-9]+$/.test(code)
  ) {
    return 'iwat';
  }
  if (
    code === 'UT-AIRE-LINEA' ||
    code === 'UT-CHILLER' ||
    code === 'UT-AIRE-BAJADAS' ||
    code === 'UT-AIRE' ||
    code === 'UT-AGUA'
  ) {
    return 'piping';
  }
  if (
    code === 'ELEC-L' ||
    code === 'ELEC-E' ||
    code === 'ELEC-I' ||
    code === 'TAB-L' ||
    code === 'TAB-M' ||
    code === 'EREMA-TAB' ||
    code === 'MA-2308001'
  ) {
    return 'electrico';
  }
  return null;
}

function classifyNaveChild(name) {
  if (!name || !name.startsWith('NAVE')) return null;
  let sub = name.slice(4);
  if (sub.startsWith('.')) sub = sub.slice(1);
  if (
    sub.startsWith('muro_') ||
    sub.startsWith('sala_') ||
    sub.startsWith('marco_') ||
    sub.startsWith('columna_') ||
    sub.startsWith('zapata_')
  ) {
    return 'muros';
  }
  if (sub.startsWith('losa') || sub.startsWith('zona_')) {
    return 'losa';
  }
  if (sub.startsWith('etiqueta_col_') || sub.startsWith('txt_')) {
    return 'etiquetas';
  }
  return null;
}

function cleanText(str) {
  return String(str)
    .replaceAll(' \u2014 ', ', ')
    .replaceAll('\u2014', ', ')
    .replaceAll(';', ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatNum(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
  return Number(val).toLocaleString('es-CL', { maximumFractionDigits: 2 });
}

function escapeHtml(str) {
  return cleanText(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function isObjectVisible(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function updateProgressUI(loaded, total) {
  const safeTotal = total && total > 0 ? total : 6710886;
  const pct = Math.min(100, Math.round((loaded / safeTotal) * 100));
  dom.progressFill.style.width = `${pct}%`;
  dom.progressTrack.setAttribute('aria-valuenow', String(pct));
  dom.progressPct.textContent = `${pct}%`;
  const mbLoaded = (loaded / (1024 * 1024)).toFixed(2).replace('.', ',');
  const mbTotal = (safeTotal / (1024 * 1024)).toFixed(2).replace('.', ',');
  dom.progressMb.textContent = `${mbLoaded} / ${mbTotal} MB`;
}

async function detectProtectedMode() {
  try {
    const res = await fetch(PATHS.config, { cache: 'no-store' });
    if (res.ok) {
      const cfg = await res.json();
      if (typeof cfg?.encrypted === 'boolean') return cfg.encrypted;
    }
  } catch {
    // Fallback to HEAD check below
  }
  try {
    const head = await fetch(PATHS.glbEnc, { method: 'HEAD', cache: 'no-store' });
    return head.ok;
  } catch {
    return false;
  }
}

async function deriveAesKey(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

async function decryptSb3dBuffer(arrayBuffer, password) {
  const bytes = new Uint8Array(arrayBuffer);
  if (
    bytes.length < 48 ||
    bytes[0] !== 0x53 ||
    bytes[1] !== 0x42 ||
    bytes[2] !== 0x33 ||
    bytes[3] !== 0x44
  ) {
    throw new Error('Formato .enc inválido');
  }
  const salt = bytes.slice(4, 20);
  const iv = bytes.slice(20, 32);
  const ciphertextAndTag = bytes.slice(32);
  const key = await deriveAesKey(password, salt);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertextAndTag);
}

async function fetchBinaryWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${url}`);
  const total = Number(res.headers.get('Content-Length')) || 0;
  if (!res.body) {
    const buf = await res.arrayBuffer();
    if (onProgress) onProgress(buf.byteLength, total || buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (onProgress) onProgress(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out.buffer;
}

async function resolveProtectedCredentials(electricoEncBuf) {
  const cached = sessionStorage.getItem(SESSION_KEY_STORAGE);
  if (cached) {
    try {
      const plainBuf = await decryptSb3dBuffer(electricoEncBuf, cached);
      const electricoJson = JSON.parse(new TextDecoder().decode(plainBuf));
      return { password: cached, electricoJson };
    } catch {
      sessionStorage.removeItem(SESSION_KEY_STORAGE);
    }
  }

  dom.authOverlay.classList.remove('hidden');
  dom.authPassword.focus();

  return new Promise((resolve) => {
    const onSubmit = async (e) => {
      e.preventDefault();
      const candidate = dom.authPassword.value;
      if (!candidate) return;
      dom.authSubmit.disabled = true;
      dom.authError.classList.add('hidden');
      try {
        const plainBuf = await decryptSb3dBuffer(electricoEncBuf, candidate);
        const electricoJson = JSON.parse(new TextDecoder().decode(plainBuf));
        sessionStorage.setItem(SESSION_KEY_STORAGE, candidate);
        dom.authForm.removeEventListener('submit', onSubmit);
        dom.authOverlay.classList.add('hidden');
        resolve({ password: candidate, electricoJson });
      } catch {
        dom.authError.textContent = 'Clave incorrecta';
        dom.authError.classList.remove('hidden');
        dom.authPassword.select();
      } finally {
        dom.authSubmit.disabled = false;
      }
    };
    dom.authForm.addEventListener('submit', onSubmit);
  });
}

async function main() {
  if (!checkWebGL2()) {
    showFatalError(
      'Tu navegador o dispositivo no soporta WebGL2, requerido para renderizar la Planta San Bernardo. Actualiza tu navegador o activa la aceleración por hardware.'
    );
    return;
  }

  const loadStartMs = performance.now();

  const state = {
    mode: 'orbit',
    quality: 'medium',
    ssaoEnabled: false,
    activeCameraId: 'CAM_GENERAL',
    camAnim: null,
    layerState: Object.fromEntries(LAYER_DEFS.map((l) => [l.id, l.defaultOn])),
    layerNodes: Object.fromEntries(LAYER_DEFS.map((l) => [l.id, []])),
    labelNodes: [],
    equipmentGroups: [],
    equipmentByCode: new Map(),
    selectedEntry: null,
    selectionHelper: null,
    clonedMaterials: [],
    equiposData: null,
    electricoData: null,
    loadTimeMs: 0,
    fpsAvg: 0,
    keys: new Set(),
    pointerDownPos: null
  };

  // Scene & Camera
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xE9ECEF);

  const camera = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.15,
    600
  );

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  // Lights
  const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x334155, 0.55);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
  dirLight.position.set(42, 78, 25);
  dirLight.target.position.set(50, 0, -22);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.left = -75;
  dirLight.shadow.camera.right = 75;
  dirLight.shadow.camera.top = 55;
  dirLight.shadow.camera.bottom = -55;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 180;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Controls
  const orbitControls = new OrbitControls(camera, dom.canvas);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.08;
  orbitControls.maxPolarAngle = Math.PI * 0.495;
  orbitControls.minDistance = 1.2;
  orbitControls.maxDistance = 260;

  const walkControls = new PointerLockControls(camera, dom.canvas);
  walkControls.addEventListener('lock', () => {
    dom.walkHint.classList.add('hidden');
  });
  walkControls.addEventListener('unlock', () => {
    if (state.mode === 'walk') {
      dom.walkHint.classList.remove('hidden');
    }
  });

  // Composer for optional SSAO
  let composer = null;
  let ssaoPass = null;
  function ensureComposer() {
    if (composer) return;
    composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
    ssaoPass.kernelRadius = QUALITY_PRESETS[state.quality].ssaoRadius;
    ssaoPass.minDistance = 0.002;
    ssaoPass.maxDistance = 0.14;
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(ssaoPass);
    composer.addPass(outputPass);
  }

  // Apply initial camera
  function applyCameraImmediate(camDef) {
    camera.position.set(...camDef.pos);
    orbitControls.target.set(...camDef.target);
    orbitControls.update();
  }
  applyCameraImmediate(CAMERAS[0]);

  function findCamera(name) {
    if (!name) return null;
    const norm = String(name).trim().toLowerCase();
    return (
      CAMERAS.find(
        (c) =>
          c.id.toLowerCase() === norm ||
          c.label.toLowerCase() === norm
      ) || null
    );
  }

  function updateCameraButtonsUI() {
    for (const btn of dom.cameraGrid.querySelectorAll('.btn-cam')) {
      btn.classList.toggle('active', btn.dataset.camId === state.activeCameraId);
    }
  }

  function selectCamera(name, animate = true) {
    const camDef = findCamera(name);
    if (!camDef) return false;
    if (state.mode !== 'orbit') {
      setMode('orbit');
    }
    state.activeCameraId = camDef.id;
    updateCameraButtonsUI();

    if (!animate) {
      state.camAnim = null;
      applyCameraImmediate(camDef);
      return true;
    }

    state.camAnim = {
      startTime: performance.now(),
      duration: 450,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(...camDef.pos),
      fromTarget: orbitControls.target.clone(),
      toTarget: new THREE.Vector3(...camDef.target)
    };
    return true;
  }

  function clampWalkPosition() {
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, WALK_BOUNDS.minX, WALK_BOUNDS.maxX);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, WALK_BOUNDS.minZ, WALK_BOUNDS.maxZ);
    camera.position.y = WALK_BOUNDS.eyeY;
  }

  function setMode(nextMode, tryLock = true) {
    if (nextMode !== 'orbit' && nextMode !== 'walk') return false;
    if (state.mode === nextMode) return true;

    state.mode = nextMode;
    state.camAnim = null;

    if (nextMode === 'walk') {
      orbitControls.enabled = false;
      clampWalkPosition();
      // Orient camera horizontally while preserving yaw
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      dir.y = 0;
      if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
      dir.normalize();
      camera.lookAt(camera.position.clone().add(dir));

      dom.btnMode.setAttribute('aria-pressed', 'true');
      dom.btnModeLabel.textContent = 'Caminata 1,70 m';
      dom.crosshair.classList.remove('hidden');
      dom.walkHint.classList.remove('hidden');
      dom.canvas.style.cursor = 'crosshair';

      if (tryLock) {
        try {
          walkControls.lock();
        } catch {
          // Headless or missing user gesture: WASD still works
        }
      }
    } else {
      if (walkControls.isLocked) {
        walkControls.unlock();
      }
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      orbitControls.target.copy(camera.position).addScaledVector(forward, 8);
      orbitControls.enabled = true;
      orbitControls.update();

      dom.btnMode.setAttribute('aria-pressed', 'false');
      dom.btnModeLabel.textContent = 'Órbita';
      dom.crosshair.classList.add('hidden');
      dom.walkHint.classList.add('hidden');
      dom.canvas.style.cursor = 'grab';
    }
    return true;
  }

  function applyQuality(presetKey) {
    const preset = QUALITY_PRESETS[presetKey] || QUALITY_PRESETS.medium;
    const prevShadows = renderer.shadowMap.enabled;
    state.quality = presetKey;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dprCap));
    renderer.shadowMap.enabled = preset.shadows;
    dirLight.castShadow = preset.shadows;
    if (preset.shadows && preset.shadowSize) {
      if (dirLight.shadow.mapSize.width !== preset.shadowSize) {
        dirLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
        if (dirLight.shadow.map) {
          dirLight.shadow.map.dispose();
          dirLight.shadow.map = null;
        }
      }
      dirLight.shadow.needsUpdate = true;
    }
    if (prevShadows !== preset.shadows) {
      scene.traverse((obj) => {
        if (obj.isMesh && obj.material && !Array.isArray(obj.material)) {
          obj.material.needsUpdate = true;
        }
      });
    }
    scene.environmentIntensity = preset.envIntensity;
    if (ssaoPass) {
      ssaoPass.kernelRadius = preset.ssaoRadius;
    }
    if (composer) {
      composer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  function applyVisibility() {
    for (const layer of LAYER_DEFS) {
      if (layer.id === 'etiquetas') continue;
      const visible = Boolean(state.layerState[layer.id]);
      for (const node of state.layerNodes[layer.id]) {
        node.visible = visible;
      }
    }
    const labelsOn = Boolean(state.layerState.etiquetas);
    for (const node of state.labelNodes) {
      node.visible = labelsOn;
    }
    if (dirLight.castShadow) {
      dirLight.shadow.needsUpdate = true;
    }
  }

  function setLayer(id, visible) {
    if (!(id in state.layerState)) return false;
    state.layerState[id] = Boolean(visible);
    const input = dom.layerList.querySelector(`input[data-layer-id="${id}"]`);
    if (input) input.checked = state.layerState[id];
    applyVisibility();
    return true;
  }

  // Equipment lookup logic
  function formatKw(val) {
    const f = formatNum(val);
    return f ? `${f} kW` : null;
  }

  function formatArranque(arr) {
    if (!arr) return 'sin dato';
    const legend = state.electricoData?.leyenda_arranque?.[arr];
    return legend ? `${arr} (${legend})` : String(arr);
  }

  function formatAgua(rec) {
    if (!rec) return 'sin dato';
    const parts = [];
    if (rec.agua_in !== null && rec.agua_in !== undefined) parts.push(`Entrada: ${formatNum(rec.agua_in)} m³/h`);
    if (rec.agua_out !== null && rec.agua_out !== undefined) parts.push(`Salida: ${formatNum(rec.agua_out)} m³/h`);
    if (rec.agua_con) parts.push(`Conexión: ${cleanText(rec.agua_con)}`);
    return parts.length ? parts.join(' · ') : 'sin dato';
  }

  function getSignalsForCode(code) {
    const senales = state.equiposData?.senales || {};
    const list = [];
    if (code === '420' || code === 'ERE01' || code === 'TAB-L' || code === 'EREMA-TAB') {
      if (senales['440']) list.push(`440: ${senales['440']}`);
    }
    if (code === '200' || code === '100' || code === '0M1' || IWAT_TAGS.has(code)) {
      if (senales['460']) list.push(`460: ${senales['460']}`);
    }
    if (code === '100') {
      if (senales['480']) list.push(`480: ${senales['480']}`);
    }
    return list;
  }

  function resolveEquipmentData(code) {
    const eq = state.equiposData;
    const el = state.electricoData;
    if (!eq) return null;

    // 1. Lindner 100..420
    if (/^\d{3}$/.test(code) && eq.lindner?.[code]) {
      const base = eq.lindner[code];
      const prefix = Math.floor(Number(code) / 10);
      const subMotors = Object.entries(eq.lindner)
        .filter(([k]) => k !== code && Math.floor(Number(k) / 10) === prefix)
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([k, v]) => ({ code: k, ...v }));
      const carga = el?.lindner_cargas?.find((c) => c.pos === code) || null;
      let kwText = null;
      if (base.kw && base.kw > 0) {
        kwText = formatKw(base.kw);
      } else if (carga?.kw && carga.kw > 0) {
        kwText = `${formatKw(carga.kw)} (total grupo)`;
      }
      const arrVal = base.arr || carga?.arranque || null;
      const signals = getSignalsForCode(code);
      if (base.nota) signals.push(base.nota);

      return {
        found: true,
        code,
        nombre: base.nombre,
        subtitulo: base.en || null,
        kwText: kwText || 'sin dato',
        arrText: formatArranque(arrVal),
        aguaText: formatAgua(base),
        aireText: base.aire ? cleanText(base.aire) : 'sin dato',
        senalesText: signals.length ? cleanText(signals.join(' · ')) : 'sin dato',
        subMotors
      };
    }

    // 2. EREMA ERE01..ERE10
    if (EREMA_MAP[code]) {
      const key = EREMA_MAP[code];
      const base = eq.erema?.[key];
      if (!base) return null;
      const carga = el?.erema_cargas?.find((c) => c.pos === code) || null;
      const kwNum = base.kw ?? carga?.kw ?? null;
      const arrVal = base.arr || carga?.arranque || null;
      const signals = getSignalsForCode(code);
      if (base.drive) signals.push(`Drive: ${base.drive}`);
      if (base.nota) signals.push(base.nota);

      return {
        found: true,
        code,
        nombre: base.nombre,
        subtitulo: key,
        kwText: formatKw(kwNum) || 'sin dato',
        arrText: formatArranque(arrVal),
        aguaText: formatAgua(base),
        aireText: base.aire ? cleanText(base.aire) : 'sin dato',
        senalesText: signals.length ? cleanText(signals.join(' · ')) : 'sin dato',
        subMotors: []
      };
    }

    // 3. Auxiliares
    let auxKey = null;
    if (code === 'ERE12') auxKey = 'CHILLER';
    else if (code === 'MAXI1' || code === 'MAXI2') auxKey = 'MAXI';
    else if (eq.auxiliares?.[code]) auxKey = code;

    if (auxKey && eq.auxiliares?.[auxKey]) {
      const base = eq.auxiliares[auxKey];
      const signals = [];
      if (base.kw_frio) signals.push(`Capacidad térmica/frío: ${formatNum(base.kw_frio)} kW`);
      if (base.nota) signals.push(base.nota);
      return {
        found: true,
        code,
        nombre: base.nombre,
        subtitulo: auxKey,
        kwText: formatKw(base.kw) || 'sin dato',
        arrText: formatArranque(base.arr),
        aguaText: formatAgua(base),
        aireText: base.aire ? cleanText(base.aire) : 'sin dato',
        senalesText: signals.length ? cleanText(signals.join(' · ')) : 'sin dato',
        subMotors: []
      };
    }

    // 4. IWAT (0M1 directo + tags P&ID dentro de nombres de equipos.iwat)
    if (code === '0M1' && eq.iwat?.['0M1']) {
      const base = eq.iwat['0M1'];
      const signals = getSignalsForCode(code);
      if (base.nota) signals.push(base.nota);
      return {
        found: true,
        code,
        nombre: base.nombre,
        subtitulo: 'IWAT',
        kwText: formatKw(base.kw) || 'sin dato',
        arrText: formatArranque(base.arr),
        aguaText: formatAgua(base),
        aireText: base.aire ? cleanText(base.aire) : 'sin dato',
        senalesText: signals.length ? cleanText(signals.join(' · ')) : 'sin dato',
        subMotors: []
      };
    }

    if (IWAT_TAGS.has(code) && eq.iwat) {
      const tagRegex = new RegExp(`\\b${code}\\b`);
      const matchEntry = Object.entries(eq.iwat).find(
        ([k, v]) => k === code || (v?.nombre && tagRegex.test(v.nombre))
      );
      if (matchEntry) {
        const [itemNum, base] = matchEntry;
        const signals = getSignalsForCode(code);
        if (base.nota) signals.push(base.nota);
        return {
          found: true,
          code,
          nombre: base.nombre,
          subtitulo: `IWAT #${itemNum}`,
          kwText: formatKw(base.kw) || 'sin dato',
          arrText: formatArranque(base.arr),
          aguaText: formatAgua(base),
          aireText: base.aire ? cleanText(base.aire) : 'sin dato',
          senalesText: signals.length ? cleanText(signals.join(' · ')) : 'sin dato',
          subMotors: []
        };
      }
    }

    return { found: false, code };
  }

  function clearSelection() {
    if (state.selectionHelper) {
      scene.remove(state.selectionHelper);
      state.selectionHelper.dispose();
      state.selectionHelper = null;
    }
    for (const item of state.clonedMaterials) {
      item.mesh.material = item.origMat;
    }
    const disposed = new Set();
    for (const item of state.clonedMaterials) {
      if (!disposed.has(item.cloneMat)) {
        item.cloneMat.dispose();
        disposed.add(item.cloneMat);
      }
    }
    state.clonedMaterials = [];
    state.selectedEntry = null;
    dom.panelEquipment.classList.add('hidden');
  }

  function renderEquipmentPanel(entry) {
    const info = resolveEquipmentData(entry.code);
    dom.eqCode.textContent = entry.code;

    if (!info || !info.found) {
      dom.eqName.textContent = entry.displayName;
      dom.eqBody.innerHTML = `<div class="eq-empty">sin datos en equipos_sb.json</div>`;
      dom.panelEquipment.classList.remove('hidden');
      return;
    }

    dom.eqName.textContent = cleanText(info.nombre);
    const subHtml = info.subMotors.length
      ? `
        <h3 class="submotors-title">Sub-motores (${info.subMotors.length})</h3>
        <div class="submotor-list">
          ${info.subMotors
            .map(
              (sm) => `
              <div class="submotor-row">
                <div class="submotor-head">
                  <span>${escapeHtml(sm.code)} · ${escapeHtml(sm.nombre)}</span>
                  <span class="tabular">${escapeHtml(formatKw(sm.kw) || 'sin dato')}</span>
                </div>
                <div class="submotor-meta">
                  Arranque: ${escapeHtml(formatArranque(sm.arr))}${sm.rpm ? ` · ${escapeHtml(sm.rpm)} rpm` : ''}${sm.cant ? ` · Cant: ${escapeHtml(sm.cant)}` : ''}${sm.nota ? ` · ${escapeHtml(sm.nota)}` : ''}
                </div>
              </div>`
            )
            .join('')}
        </div>`
      : '';

    dom.eqBody.innerHTML = `
      <div class="eq-list">
        <div class="eq-row">
          <div class="eq-row-label">Nombre</div>
          <div class="eq-row-value">${escapeHtml(info.nombre)}${info.subtitulo ? ` <span class="eq-subtitle">(${escapeHtml(info.subtitulo)})</span>` : ''}</div>
        </div>
        <div class="eq-row">
          <div class="eq-row-label">Código de posición</div>
          <div class="eq-row-value tabular">${escapeHtml(info.code)}</div>
        </div>
        <div class="eq-row">
          <div class="eq-row-label">Potencia (kW)</div>
          <div class="eq-row-value tabular">${escapeHtml(info.kwText)}</div>
        </div>
        <div class="eq-row">
          <div class="eq-row-label">Tipo de arranque</div>
          <div class="eq-row-value">${escapeHtml(info.arrText)}</div>
        </div>
        <div class="eq-row">
          <div class="eq-row-label">Agua</div>
          <div class="eq-row-value">${escapeHtml(info.aguaText)}</div>
        </div>
        <div class="eq-row">
          <div class="eq-row-label">Aire</div>
          <div class="eq-row-value">${escapeHtml(info.aireText)}</div>
        </div>
        <div class="eq-row">
          <div class="eq-row-label">Señales y notas</div>
          <div class="eq-row-value">${escapeHtml(info.senalesText)}</div>
        </div>
      </div>
      ${subHtml}
    `;
    dom.panelEquipment.classList.remove('hidden');
  }

  function highlightEntry(entry) {
    clearSelection();
    if (!entry) return;
    state.selectedEntry = entry;

    if (!entry.box.isEmpty()) {
      const helper = new THREE.Box3Helper(entry.box, 0x4A6400);
      scene.add(helper);
      state.selectionHelper = helper;
    }

    const cloneCache = new Map();
    for (const mesh of entry.meshes) {
      if (!mesh.material || Array.isArray(mesh.material)) continue;
      const origMat = mesh.material;
      let cloneMat = cloneCache.get(origMat);
      if (!cloneMat) {
        cloneMat = origMat.clone();
        if ('emissive' in cloneMat && cloneMat.emissive) {
          cloneMat.emissive.setHex(0xB1D500);
          cloneMat.emissiveIntensity = 0.28;
        }
        cloneCache.set(origMat, cloneMat);
      }
      mesh.material = cloneMat;
      state.clonedMaterials.push({ mesh, origMat, cloneMat });
    }

    renderEquipmentPanel(entry);
  }

  function selectEquipment(code) {
    if (!code) {
      clearSelection();
      return false;
    }
    const entry = state.equipmentByCode.get(String(code));
    if (!entry) return false;
    highlightEntry(entry);
    return true;
  }

  // Picking with precomputed Box3 AABB + Raycaster mesh refinement
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function pickAtNdc(ndcX, ndcY) {
    pointerNdc.set(ndcX, ndcY);
    raycaster.setFromCamera(pointerNdc, camera);

    const candidateMeshes = [];
    for (const entry of state.equipmentGroups) {
      if (!entry.root.visible || entry.box.isEmpty()) continue;
      if (!raycaster.ray.intersectsBox(entry.box)) continue;
      for (const m of entry.meshes) {
        if (m.visible && isObjectVisible(m)) {
          candidateMeshes.push(m);
        }
      }
    }

    if (!candidateMeshes.length) {
      clearSelection();
      return null;
    }

    const hits = raycaster.intersectObjects(candidateMeshes, false);
    if (!hits.length) {
      clearSelection();
      return null;
    }

    const hitCode = hits[0].object.userData.equipmentCode;
    const entry = state.equipmentByCode.get(hitCode);
    if (entry) {
      highlightEntry(entry);
      return entry.code;
    }
    return null;
  }

  // Build UI controls
  function initUI() {
    for (const cam of CAMERAS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-cam';
      btn.dataset.camId = cam.id;
      btn.textContent = cam.label;
      btn.addEventListener('click', () => selectCamera(cam.id, true));
      dom.cameraGrid.appendChild(btn);
    }
    updateCameraButtonsUI();

    for (const layer of LAYER_DEFS) {
      const label = document.createElement('label');
      label.className = 'layer-item';
      const left = document.createElement('span');
      left.className = 'layer-left';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = layer.defaultOn;
      cb.dataset.layerId = layer.id;
      cb.addEventListener('change', () => setLayer(layer.id, cb.checked));
      const text = document.createElement('span');
      text.textContent = layer.label;
      left.append(cb, text);

      const count = document.createElement('span');
      count.className = 'layer-count';
      count.dataset.layerCount = layer.id;
      count.textContent = '0';

      label.append(left, count);
      dom.layerList.appendChild(label);
    }

    dom.btnLayersAll.addEventListener('click', () => {
      for (const layer of LAYER_DEFS) setLayer(layer.id, true);
    });
    dom.btnLayersNone.addEventListener('click', () => {
      for (const layer of LAYER_DEFS) setLayer(layer.id, false);
    });

    dom.btnMode.addEventListener('click', () => {
      setMode(state.mode === 'orbit' ? 'walk' : 'orbit');
    });

    dom.selectQuality.addEventListener('change', () => {
      applyQuality(dom.selectQuality.value);
    });

    dom.chkSsao.addEventListener('change', () => {
      state.ssaoEnabled = dom.chkSsao.checked;
      if (state.ssaoEnabled) ensureComposer();
    });

    dom.btnToggleSidebar.addEventListener('click', () => {
      const hidden = dom.sidebarLeft.classList.toggle('hidden');
      dom.btnToggleSidebar.setAttribute('aria-expanded', String(!hidden));
    });

    dom.btnCloseEq.addEventListener('click', clearSelection);

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      state.keys.add(e.code);
      if (e.code === 'KeyV' && !e.repeat) {
        setMode(state.mode === 'orbit' ? 'walk' : 'orbit');
      } else if (e.code === 'Escape' && state.mode === 'orbit') {
        clearSelection();
      }
    });

    window.addEventListener('keyup', (e) => {
      state.keys.delete(e.code);
    });

    // Pointer events for picking & walk lock
    dom.canvas.addEventListener('pointerdown', (e) => {
      state.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (state.mode === 'orbit') {
        state.camAnim = null;
      }
    });

    dom.canvas.addEventListener('click', (e) => {
      if (state.mode === 'walk') {
        if (walkControls.isLocked) {
          pickAtNdc(0, 0);
          return;
        }
        // In walk mode after Esc: pick if clicking equipment, else lock pointer
        const rect = dom.canvas.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        const hit = pickAtNdc(ndcX, ndcY);
        if (!hit) {
          try {
            walkControls.lock();
          } catch {
            // ignore
          }
        }
        return;
      }

      if (!state.pointerDownPos) return;
      const dx = e.clientX - state.pointerDownPos.x;
      const dy = e.clientY - state.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 5) return;

      const rect = dom.canvas.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pickAtNdc(ndcX, ndcY);
    });
  }

  initUI();

  // Load JSONs, HDRI, and GLB concurrently
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const rgbePromise = new Promise((resolve, reject) => {
    new RGBELoader().load(
      PATHS.hdri,
      (hdrTex) => {
        const envRT = pmrem.fromEquirectangular(hdrTex);
        scene.environment = envRT.texture;
        hdrTex.dispose();
        pmrem.dispose();
        resolve();
      },
      undefined,
      (err) => reject(err)
    );
  });

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(PATHS.draco);

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  try {
    const isProtected = await detectProtectedMode();
    let equiposJson;
    let electricoJson;
    let gltf;

    if (!isProtected) {
      const dataPromise = Promise.all([
        fetch(PATHS.equipos).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status} al leer ${PATHS.equipos}`);
          return r.json();
        }),
        fetch(PATHS.electrico).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status} al leer ${PATHS.electrico}`);
          return r.json();
        })
      ]);

      const glbPromise = new Promise((resolve, reject) => {
        dom.loaderStatus.textContent = 'Descargando y decodificando geometría Draco...';
        gltfLoader.load(
          PATHS.glb,
          (loadedGltf) => resolve(loadedGltf),
          (xhr) => updateProgressUI(xhr.loaded || 0, xhr.total || 0),
          (err) => reject(err)
        );
      });

      const [, [eqRes, elRes], loadedGltf] = await Promise.all([
        rgbePromise,
        dataPromise,
        glbPromise
      ]);
      equiposJson = eqRes;
      electricoJson = elRes;
      gltf = loadedGltf;
    } else {
      dom.loaderStatus.textContent = 'Verificando acceso protegido...';
      const electricoEncBuf = await fetchBinaryWithProgress(PATHS.electricoEnc);
      const authResult = await resolveProtectedCredentials(electricoEncBuf);
      electricoJson = authResult.electricoJson;

      dom.loaderStatus.textContent = 'Descargando y descifrando modelo 3D protegido...';
      const [equiposEncBuf, glbEncBuf] = await Promise.all([
        fetchBinaryWithProgress(PATHS.equiposEnc),
        fetchBinaryWithProgress(PATHS.glbEnc, updateProgressUI)
      ]);

      const [equiposPlainBuf, glbPlainBuf] = await Promise.all([
        decryptSb3dBuffer(equiposEncBuf, authResult.password),
        decryptSb3dBuffer(glbEncBuf, authResult.password)
      ]);
      equiposJson = JSON.parse(new TextDecoder().decode(equiposPlainBuf));

      dom.loaderStatus.textContent = 'Decodificando geometría Draco...';
      const parsedGltf = await new Promise((resolve, reject) => {
        gltfLoader.parse(glbPlainBuf, './', resolve, reject);
      });
      await rgbePromise;
      gltf = parsedGltf;
    }

    state.equiposData = equiposJson;
    state.electricoData = electricoJson;

    const modelRoot = gltf.scene;
    scene.add(modelRoot);
    modelRoot.updateMatrixWorld(true);

    // Index nodes for layers and equipment picking
    for (const rootChild of modelRoot.children) {
      const code = extractRootCode(rootChild.name);
      const rootLayer = classifyLayerForRoot(code);
      if (rootLayer && state.layerNodes[rootLayer]) {
        state.layerNodes[rootLayer].push(rootChild);
      }

      const eqMeshes = [];
      const eqBox = new THREE.Box3();

      rootChild.traverse((node) => {
        if (code === 'NAVE') {
          const naveLayer = classifyNaveChild(node.name);
          if (naveLayer === 'etiquetas') {
            state.labelNodes.push(node);
            state.layerNodes.etiquetas.push(node);
          } else if (naveLayer) {
            state.layerNodes[naveLayer].push(node);
          }
        } else if (isLabelNode(node.name, code)) {
          state.labelNodes.push(node);
          state.layerNodes.etiquetas.push(node);
        }

        if (node.isMesh) {
          node.frustumCulled = true;
          node.castShadow = true;
          node.receiveShadow = true;
          if (code && !EXCLUDED_PICK_CODES.has(code)) {
            node.userData.equipmentCode = code;
            eqMeshes.push(node);
            if (!isLabelNode(node.name, code)) {
              eqBox.expandByObject(node);
            }
          }
        }
      });

      if (code && !EXCLUDED_PICK_CODES.has(code) && eqMeshes.length > 0) {
        if (eqBox.isEmpty()) {
          eqBox.setFromObject(rootChild);
        }
        const rawDisplay = rootChild.name.startsWith(`SB_${code}_`)
          ? rootChild.name.slice(3 + code.length + 1).replaceAll('_', ' ')
          : rootChild.name;
        const entry = {
          code,
          displayName: rawDisplay,
          root: rootChild,
          box: eqBox,
          meshes: eqMeshes
        };
        state.equipmentGroups.push(entry);
        state.equipmentByCode.set(code, entry);
      }
    }

    // Update layer badge counts
    for (const layer of LAYER_DEFS) {
      const el = dom.layerList.querySelector(`[data-layer-count="${layer.id}"]`);
      if (el) el.textContent = String(state.layerNodes[layer.id].length);
    }

    applyQuality(state.quality);
    applyVisibility();

    state.loadTimeMs = Math.round(performance.now() - loadStartMs);
    dom.hudLoad.textContent = `${(state.loadTimeMs / 1000).toFixed(2).replace('.', ',')} s`;
    dom.loaderOverlay.classList.add('hidden');
  } catch (err) {
    console.error(err);
    showFatalError(`Error cargando recursos del visor: ${err?.message || err}`);
    return;
  }

  // Resize handling
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
  });

  // Expose automation helpers
  window.__VISOR__ = {
    getStats: () => ({
      fps: Number(state.fpsAvg.toFixed(1)),
      loadTimeMs: state.loadTimeMs,
      mode: state.mode,
      quality: state.quality,
      ssao: state.ssaoEnabled,
      equipmentCount: state.equipmentGroups.length,
      triangles: renderer.info.render.triangles,
      calls: renderer.info.render.calls
    }),
    selectCamera: (name) => selectCamera(name, false),
    setLayer: (id, visible) => setLayer(id, visible),
    selectEquipment: (code) => selectEquipment(code),
    setMode: (mode) => setMode(mode, false),
    getCameraPos: () => ({
      position: camera.position.toArray().map((n) => Number(n.toFixed(3))),
      target: orbitControls.target.toArray().map((n) => Number(n.toFixed(3)))
    })
  };

  // Main render loop
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let lastFpsUpdate = lastTime;

  const walkForward = new THREE.Vector3();
  const walkRight = new THREE.Vector3();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    // FPS measurement
    fpsAccum += dt;
    fpsFrames += 1;
    if (now - lastFpsUpdate >= 500 && fpsAccum > 0) {
      state.fpsAvg = fpsFrames / fpsAccum;
      dom.hudFps.textContent = `${Math.round(state.fpsAvg)} FPS`;
      fpsAccum = 0;
      fpsFrames = 0;
      lastFpsUpdate = now;
    }

    // Camera transition in orbit mode
    if (state.camAnim && state.mode === 'orbit') {
      const t = Math.min(1, (now - state.camAnim.startTime) / state.camAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(state.camAnim.fromPos, state.camAnim.toPos, ease);
      orbitControls.target.lerpVectors(state.camAnim.fromTarget, state.camAnim.toTarget, ease);
      if (t >= 1) state.camAnim = null;
    }

    if (state.mode === 'orbit') {
      orbitControls.update();
    } else {
      const moveForward =
        (state.keys.has('KeyW') || state.keys.has('ArrowUp') ? 1 : 0) -
        (state.keys.has('KeyS') || state.keys.has('ArrowDown') ? 1 : 0);
      const moveSide =
        (state.keys.has('KeyD') || state.keys.has('ArrowRight') ? 1 : 0) -
        (state.keys.has('KeyA') || state.keys.has('ArrowLeft') ? 1 : 0);

      if (moveForward !== 0 || moveSide !== 0) {
        const speed =
          state.keys.has('ShiftLeft') || state.keys.has('ShiftRight')
            ? WALK_BOUNDS.speedRun
            : WALK_BOUNDS.speedWalk;

        camera.getWorldDirection(walkForward);
        walkForward.y = 0;
        if (walkForward.lengthSq() > 1e-6) walkForward.normalize();
        walkRight.crossVectors(walkForward, camera.up).normalize();

        const moveVec = new THREE.Vector3()
          .addScaledVector(walkForward, moveForward)
          .addScaledVector(walkRight, moveSide);
        if (moveVec.lengthSq() > 0) {
          moveVec.normalize().multiplyScalar(speed * dt);
          camera.position.add(moveVec);
        }
      }
      clampWalkPosition();
    }

    if (state.ssaoEnabled && composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  requestAnimationFrame(animate);
}

main();
