import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from '../vendor/three/addons/exporters/GLTFExporter.js';

const $ = (selector) => document.querySelector(selector);
const experience = $('#experience');
const canvas = $('#sceneCanvas');
const pepperCanvas = $('#pepperCanvas');
const pepperContext = pepperCanvas.getContext('2d');
const clipCanvas = document.createElement('canvas');
const clipContext = clipCanvas.getContext('2d');
const video = $('#handVideo');
const handCanvas = $('#gestureLandmarks');
const handCursor = $('#handCursor');
const cameraBackdrop = $('#cameraBackdrop');
const gestureHud = $('#gestureHud');
const cameraLoading = $('#cameraLoading');

const scene = new THREE.Scene();
scene.background = null;
scene.fog = null;
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(5.2, 3.1, 6.2);
let renderQuality = 'high';
let pepperGhostEnabled = false;
let speedHandPreference = 'Left';
try { speedHandPreference = localStorage.getItem('voir-speed-hand') === 'Right' ? 'Right' : 'Left'; } catch (error) { speedHandPreference = 'Left'; }
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

function createStudioEnvironment() {
  const map = document.createElement('canvas');
  map.width = 1024;
  map.height = 512;
  const context = map.getContext('2d');
  const base = context.createLinearGradient(0, 0, 0, map.height);
  base.addColorStop(0, '#bbc8c7');
  base.addColorStop(0.32, '#4d5b5d');
  base.addColorStop(0.62, '#172126');
  base.addColorStop(1, '#030609');
  context.fillStyle = base;
  context.fillRect(0, 0, map.width, map.height);
  const panels = [
    [80, 42, 56, 250, '#d5fff5'], [288, 0, 32, 290, '#63ded4'],
    [494, 34, 112, 24, '#f1f4ed'], [740, 84, 45, 205, '#f3a36d'],
    [900, 24, 52, 245, '#d9fff4'],
  ];
  for (const [x, y, width, height, color] of panels) {
    const glow = context.createLinearGradient(x - 20, 0, x + width + 20, 0);
    glow.addColorStop(0, 'rgba(0,0,0,0)');
    glow.addColorStop(0.5, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.fillRect(x - 20, y, width + 40, height);
  }
  const texture = new THREE.CanvasTexture(map);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
scene.environment = createStudioEnvironment();
scene.environmentIntensity = 0.85;

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.15, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 2.4;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.48;
controls.update();

scene.add(new THREE.HemisphereLight(0x9cefeb, 0x171d27, 1.45));
const key = new THREE.DirectionalLight(0xc5fff8, 3.5);
key.position.set(-4, 7, 5);
key.castShadow = true;
key.shadow.mapSize.set(1536, 1536);
key.shadow.camera.left = -5;
key.shadow.camera.right = 5;
key.shadow.camera.top = 5;
key.shadow.camera.bottom = -5;
key.shadow.bias = -0.0002;
scene.add(key);
const edge = new THREE.DirectionalLight(0x20d6e1, 2.5);
edge.position.set(4, 3, -5);
scene.add(edge);
const warm = new THREE.PointLight(0xff9851, 22, 8, 2);
warm.position.set(1.6, 1.4, 2.2);
scene.add(warm);
const frontFill = new THREE.PointLight(0x72ddd7, 10, 9, 2);
frontFill.position.set(-2, -1, 4);
scene.add(frontFill);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x10191f, roughness: 0.72, metalness: 0.28 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.85;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(14, 28, 0x3ac8c6, 0x14383e);
grid.position.y = -1.84;
grid.material.transparent = true;
grid.material.opacity = 0.22;
scene.add(grid);

const haloMaterial = new THREE.MeshBasicMaterial({ color: 0x32dcd4, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending });
const halo = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.008, 8, 120), haloMaterial);
halo.rotation.x = Math.PI * 0.34;
halo.position.y = 0.08;
scene.add(halo);
const haloTwo = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.004, 6, 120), new THREE.MeshBasicMaterial({ color: 0x3b9fb2, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending }));
haloTwo.rotation.set(Math.PI * 0.48, 0, Math.PI * 0.1);
haloTwo.position.y = 0.08;
scene.add(haloTwo);
floor.visible = false;
grid.visible = false;
halo.visible = false;
haloTwo.visible = false;

const modelRoot = new THREE.Group();
modelRoot.name = 'V8 engine';
scene.add(modelRoot);
const geometryById = new Map();
const components = [];
const pistonSliders = [];
let selectedId = 'full-engine';
let exploded = false;
let explosionAmount = 0;
let engineMotion = false;
let engineTime = 0;
let importedFile = null;
let handTracking = null;
let hologramEnabled = false;
let hologramMix = 0;
let hologramReady = false;
let partDetailMode = false;
let detailVisibility = null;
let xrayEnabled = false;
let modelMixer = null;
let modelActions = [];
let throttle = 0;
const materialDefaults = new WeakMap();
let projectInfo = null;
let projectAnalysis = null;
let projectAwaitingModel = false;
let referenceFiles = [];
let generatedReferenceImage = null;
let referencePreviewUrl = null;
let guideStep = 0;
let guideAuto = false;
let objectAudio = null;
let objectAudioUrl = null;
let soundEnabled = false;
let audioContext = null;
let engineAudioGain = null;
let engineAudioFilter = null;
let engineOscillators = [];
let soundFrequencies = [46, 92, 138];
let lastAudioUpdate = 0;
let clipRecorder = null;
let clipChunks = [];
let lastClipFrame = 0;
let activeQuestionRecognizer = null;
let activeQuestionController = null;
let highlightedGesture = '';
let lastFrame = performance.now();
let toastTimer = 0;
let pointerDown = null;

function metal(color, roughness, metalness, glow) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: roughness == null ? 0.26 : roughness,
    metalness: metalness == null ? 0.76 : metalness,
    emissive: glow || 0x000000,
    emissiveIntensity: glow ? 0.14 : 0,
    envMapIntensity: 1.45,
  });
}
const materials = {
  block: metal(0x293942, 0.34, 0.83, 0x06161a),
  case: metal(0x39474c, 0.38, 0.78, 0x07171a),
  bright: metal(0x8f9f9c, 0.22, 0.9, 0x071e1e),
  dark: metal(0x11191e, 0.28, 0.82),
  copper: metal(0xb65f32, 0.26, 0.82, 0x1a0803),
  hose: metal(0x141b1d, 0.43, 0.51),
  glow: new THREE.MeshStandardMaterial({ color: 0x69ebe2, roughness: 0.23, metalness: 0.84, emissive: 0x176f70, emissiveIntensity: 0.48 }),
};

function addBox(parent, dimensions, position, material, edges = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(dimensions[0], dimensions[1], dimensions[2]), material.clone());
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  if (edges) addEdgeGlow(mesh);
  return mesh;
}
function addCylinder(parent, radius, length, position, material, axis, segments = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments, 1), material.clone());
  mesh.position.set(position[0], position[1], position[2]);
  const direction = axis ? new THREE.Vector3(axis[0], axis[1], axis[2]).normalize() : new THREE.Vector3(0, 1, 0);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function addTube(parent, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(point[0], point[1], point[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 8, false), material.clone());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function inferSoundKey(text) {
  const value = String(text || '').toLowerCase();
  if (/human|body|heart|blood|medical|anatom|person|breath/.test(value)) return 'heartbeat';
  if (/dam|water|river|ocean|waterfall|hydro|pipe|flood/.test(value)) return 'water';
  if (/reactor|nuclear|power plant|turbine|factory|industrial|generator/.test(value)) return 'reactor';
  if (/car|engine|motor|vehicle|aircraft|airplane|plane|drone|helicopter|boat/.test(value)) return 'engine';
  if (/robot|computer|device|electronic|phone|camera|machine/.test(value)) return 'servo';
  return 'ambient';
}
function addEdgeGlow(mesh, color) {
  const line = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, 22),
    new THREE.LineBasicMaterial({ color: color || 0x79eee4, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  line.position.copy(mesh.position);
  line.quaternion.copy(mesh.quaternion);
  line.scale.copy(mesh.scale);
  line.renderOrder = 2;
  mesh.parent.add(line);
  mesh.userData.edgeGlow = line;
}
function addPart(id, name, explode, build, description, origin = [0, 0, 0], soundKey = null) {
  const group = new THREE.Group();
  group.name = name;
  group.userData.componentId = id;
  group.position.set(...origin);
  modelRoot.add(group);
  geometryById.set(id, group);
  const component = {
    id, name, home: group.position.clone(), explode: new THREE.Vector3(explode[0], explode[1], explode[2]).multiplyScalar(0.58), description,
    source: projectInfo?.generator === 'local-procedural' ? 'Free local composer' : 'Procedural demo', dimensions: 'Concept scale', materials: 'Procedural materials', accuracy: 'Illustrative geometry',
    soundKey: soundKey || projectInfo?.soundKey || inferSoundKey(name + ' ' + description),
  };
  build(group);
  component.home.copy(group.position);
  group.userData.voirManifest = { id, name, role: description, sound_key: component.soundKey || 'ambient' };
  components.push(component);
  return group;
}
function clearModelRoot() {
  modelRoot.traverse((object) => {
    if (object.geometry?.dispose) object.geometry.dispose();
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) material?.dispose?.();
  });
  modelRoot.clear();
}
function cylinderAlongX(parent, radius, length, x, y, z, material) {
  return addCylinder(parent, radius, length, [x, y, z], material, [1, 0, 0]);
}

function buildV8() {
  clearObjectAudio();
  clearModelRoot();
  geometryById.clear();
  components.length = 0;
  pistonSliders.length = 0;
  importedFile = null;
  hologramEnabled = false;
  hologramMix = 0;
  hologramReady = false;
  partDetailMode = false;
  detailVisibility = null;
  xrayEnabled = false;
  modelMixer = null;
  modelActions = [];
  selectedId = 'full-engine';
  $('#partPanel').classList.add('hidden');
  $('#hologramButton').classList.remove('active');
  $('#hologramButton span').textContent = 'Hologram';
  experience.classList.remove('hologram-view', 'pepper-ghost');
  pepperGhostEnabled = false;
  pepperCanvas.classList.add('hidden');
  $('#xrayButton').classList.remove('active');

  addPart('block', 'Engine block', [0, -0.25, 0], (group) => {
    addBox(group, [2.48, 0.7, 1.05], [0, -0.22, 0], materials.block);
    addBox(group, [2.48, 0.1, 1.12], [0, -0.61, 0], materials.dark);
    addBox(group, [2.35, 0.07, 1.02], [0, -0.68, 0], materials.bright, false);
    for (let index = 0; index < 8; index++) {
      const x = -1.2 + index * 0.34;
      addCylinder(group, 0.13, 0.82, [x, -0.04, 0], materials.dark);
      addCylinder(group, 0.078, 0.92, [x, 0, 0], materials.bright);
      addCylinder(group, 0.035, 0.17, [x, -0.66, 0], materials.copper, [0, 1, 0], 16);
    }
    for (let index = 0; index < 9; index++) {
      const x = -1.24 + index * 0.31;
      addBox(group, [0.04, 0.52, 1.3], [x, -0.11, 0], index % 2 ? materials.case : materials.block, false);
    }
    for (const x of [-1.17, -0.39, 0.39, 1.17]) {
      for (const z of [-0.57, 0.57]) addCylinder(group, 0.06, 0.08, [x, 0.42, z], materials.bright, [0, 1, 0], 18);
    }
  }, 'Main crankcase and cylinder housing.');

  function addBank(id, name, side, tilt) {
    const bank = addPart(id, name, [0, side * 0.92, side * 0.63], (group) => {
      group.position.set(0, 0.06, side * 0.4);
      const row = new THREE.Group();
      row.rotation.x = side * 0.5;
      group.add(row);
      addBox(row, [2.54, 0.17, 0.48], [0, 0.17, 0], materials.case);
      addBox(row, [2.58, 0.12, 0.46], [0, 0.91, 0], materials.block);
      for (let index = 0; index < 4; index++) {
        const x = -1.08 + index * 0.72;
        addCylinder(row, 0.29, 0.68, [x, 0.46, 0], materials.bright);
        addCylinder(row, 0.235, 0.77, [x, 0.43, 0], materials.dark);
        addCylinder(row, 0.20, 0.12, [x, 0.83, 0], materials.copper, [0, 1, 0]);
        addCylinder(row, 0.054, 0.11, [x, 0.96, 0], materials.glow, [0, 1, 0], 18);
      }
      for (let index = 0; index < 12; index++) {
        const x = -1.25 + index * 0.228;
        addBox(row, [0.026, 0.08, 0.44], [x, 0.19, 0], index % 2 ? materials.bright : materials.case, false);
      }
      for (let index = 0; index < 8; index++) {
        const x = -1.24 + index * 0.35;
        addCylinder(row, 0.026, 0.04, [x, 0.9, 0.19], materials.copper, [0, 1, 0], 12);
      }
    }, 'Cylinder bank, valve cover, and machined head details.');
    return bank;
  }
  const bankLeft = addBank('bank-left', 'Left cylinder bank', -1, -0.58);
  const bankRight = addBank('bank-right', 'Right cylinder bank', 1, 0.58);

  addPart('pistons', 'Piston and rod assembly', [0, -0.1, 0], (group) => {
    for (let side = -1; side <= 1; side += 2) {
      const row = new THREE.Group();
      row.position.set(0, 0.06, side * 0.4);
      row.rotation.x = side * 0.5;
      group.add(row);
      for (let index = 0; index < 4; index++) {
        const x = -1.08 + index * 0.72;
        const slider = new THREE.Group();
        slider.position.set(x, 0.24, 0);
        row.add(slider);
        addCylinder(slider, 0.18, 0.28, [0, 0.1, 0], materials.bright, [0, 1, 0], 28);
        addCylinder(slider, 0.155, 0.045, [0, 0.25, 0], materials.glow, [0, 1, 0], 24);
        addCylinder(slider, 0.032, 0.44, [0, -0.23, 0], materials.copper, [0, 1, 0], 18);
        addCylinder(slider, 0.06, 0.06, [0, -0.43, 0], materials.bright, [0, 1, 0], 18);
        pistonSliders.push({ slider, homeY: slider.position.y, phase: index * Math.PI * 0.55 + (side < 0 ? 0 : Math.PI) });
      }
    }
  }, 'Eight pistons and connecting rods.');

  addPart('crank', 'Crankshaft', [0, -0.72, 0], (group) => {
    const shaft = cylinderAlongX(group, 0.105, 2.8, 0, -0.74, 0, materials.bright);
    shaft.castShadow = true;
    for (let index = 0; index < 8; index++) {
      const x = -1.19 + index * 0.34;
      cylinderAlongX(group, 0.24, 0.13, x, -0.74, 0, index % 2 ? materials.copper : materials.bright);
      cylinderAlongX(group, 0.09, 0.28, x, -0.56, index % 2 ? 0.19 : -0.19, materials.bright);
      cylinderAlongX(group, 0.09, 0.25, x, -0.91, index % 2 ? -0.19 : 0.19, materials.bright);
    }
    cylinderAlongX(group, 0.16, 0.16, -1.38, -0.74, 0, materials.copper);
    cylinderAlongX(group, 0.16, 0.16, 1.38, -0.74, 0, materials.copper);
  }, 'Rotating crankshaft and journals.');

  addPart('intake', 'Intake manifold', [0, 1.05, 0], (group) => {
    addBox(group, [1.56, 0.26, 0.74], [0, 0.91, 0], materials.block);
    addBox(group, [1.18, 0.14, 0.55], [0, 1.1, 0], materials.bright);
    for (let index = 0; index < 6; index++) {
      const x = -0.64 + index * 0.256;
      addCylinder(group, 0.09, 0.27, [x, 1.25, index % 2 ? 0.16 : -0.16], materials.copper, [0, 1, 0], 24);
      addCylinder(group, 0.065, 0.055, [x, 1.41, index % 2 ? 0.16 : -0.16], materials.glow, [0, 1, 0], 20);
    }
    addCylinder(group, 0.14, 0.28, [0, 1.12, 0.54], materials.copper, [0, 0, 1], 32);
  }, 'Central intake manifold and throttle body.');

  addPart('exhaust-left', 'Left exhaust headers', [0, -0.05, -1.3], (group) => {
    for (let index = 0; index < 4; index++) {
      const x = -1.05 + index * 0.68;
      addTube(group, [[x, 0.42, -0.35], [x - 0.08, 0.05, -0.56], [x + 0.08, -0.44, -0.74], [x + 0.24, -0.77, -0.84]], 0.075, materials.copper);
    }
    addTube(group, [[-0.83, -0.75, -0.85], [-0.2, -0.77, -0.86], [0.55, -0.8, -0.86], [1.13, -0.8, -0.92]], 0.11, materials.bright);
    addCylinder(group, 0.14, 0.42, [1.27, -0.8, -0.92], materials.dark, [1, 0, 0], 32);
  }, 'Four tuned exhaust runners and collector.');

  addPart('exhaust-right', 'Right exhaust headers', [0, -0.05, 1.3], (group) => {
    for (let index = 0; index < 4; index++) {
      const x = -1.05 + index * 0.68;
      addTube(group, [[x, 0.42, 0.35], [x - 0.08, 0.05, 0.56], [x + 0.08, -0.44, 0.74], [x + 0.24, -0.77, 0.84]], 0.075, materials.copper);
    }
    addTube(group, [[-0.83, -0.75, 0.85], [-0.2, -0.77, 0.86], [0.55, -0.8, 0.86], [1.13, -0.8, 0.92]], 0.11, materials.bright);
    addCylinder(group, 0.14, 0.42, [1.27, -0.8, 0.92], materials.dark, [1, 0, 0], 32);
  }, 'Four tuned exhaust runners and collector.');

  addPart('front-drive', 'Front drive and pulley', [1.24, -0.2, 0], (group) => {
    const pulley = addCylinder(group, 0.58, 0.27, [1.57, -0.64, 0], materials.dark, [1, 0, 0], 56);
    addEdgeGlow(pulley, 0xffb174);
    cylinderAlongX(group, 0.46, 0.1, 1.74, -0.64, 0, materials.copper);
    cylinderAlongX(group, 0.28, 0.12, 1.82, -0.64, 0, materials.bright);
    cylinderAlongX(group, 0.1, 0.19, 1.9, -0.64, 0, materials.dark);
    for (let index = 0; index < 12; index++) {
      const angle = index * Math.PI / 6;
      addCylinder(group, 0.035, 0.08, [1.73, -0.64 + Math.cos(angle) * 0.38, Math.sin(angle) * 0.38], materials.glow, [1, 0, 0], 14);
    }
  }, 'Front pulley, hub, and drive belt wheel.');

  addPart('rear-bell', 'Rear bell housing', [-1.25, 0.12, 0], (group) => {
    const bell = addCylinder(group, 0.78, 0.36, [-1.54, -0.08, 0], materials.case, [1, 0, 0], 64);
    addEdgeGlow(bell);
    addCylinder(group, 0.56, 0.11, [-1.76, -0.08, 0], materials.dark, [1, 0, 0], 56);
    addCylinder(group, 0.22, 0.13, [-1.84, -0.08, 0], materials.copper, [1, 0, 0], 40);
    for (let index = 0; index < 16; index++) {
      const angle = index * Math.PI / 8;
      addCylinder(group, 0.028, 0.07, [-1.76, -0.08 + Math.cos(angle) * 0.67, Math.sin(angle) * 0.67], materials.bright, [1, 0, 0], 12);
    }
  }, 'Rear bell housing and output coupling.');

  // Small spark rails and rim lights give the same high contrast, electric outline seen in the reference.
  addBox(modelRoot, [0.035, 0.035, 0.035], [-1.47, 1.07, 0.55], materials.glow, false);
  for (const group of geometryById.values()) {
    group.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.material && object.material.emissiveIntensity === 0) object.material.emissiveIntensity = 0.06;
      }
    });
  }
  updatePartCount();
  updateSelection();
}

function conceptMaterial(color, metalness = 0.28, roughness = 0.34) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.2 });
}
function addConceptSphere(parent, radius, position, material) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), material.clone());
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function addConceptPart(id, name, position, explode, description, build) {
  const part = addPart(id, name, explode, (group) => {
    group.position.set(...position);
    build(group);
  }, description);
  part.source = 'Free local composer';
  part.dimensions = 'Concept scale';
  part.materials = 'Procedural preview materials';
  part.accuracy = 'Approximate concept geometry';
  return part;
}

function detectConceptType(prompt) {
  const text = prompt.toLowerCase();
  const choices = [
    ['human-body', /\b(human[\s-]?body|human[\s-]?anatomy|anatomy|anatomical|skeleton)\b/],
    ['dam', /\b(dams?|reservoirs?|hydroelectric(?:\s+(?:dam|plant|power))?)\b/],
    ['nuclear-reactor', /\b(nuclear[\s-]?reactors?|reactor vessels?|power reactors?|nuclear power plants?)\b/],
    ['lamp', /\b(lamp|lantern|light fixture)\b/],
    ['mug', /\b(mug|cup|beaker)\b/],
    ['bottle', /\b(bottle|thermos|flask)\b/],
    ['phone', /\b(phone|smartphone|mobile)\b/],
    ['laptop', /\b(laptop|notebook computer)\b/],
    ['airplane', /\b(airplane|plane|aircraft)\b/],
    ['motorcycle', /\b(motorcycle|motorbike)\b/],
    ['bicycle', /\b(bicycle|bike|cycle)\b/],
    ['car', /\b(car|vehicle|truck|bus|van|auto)\b/],
    ['chair', /\b(chair|stool|seat)\b/],
    ['table', /\b(table|desk|bench)\b/],
    ['house', /\b(house|home|building|cabin)\b/],
    ['tree', /\b(tree|plant|flower|pine)\b/],
    ['robot', /\b(robot|android)\b/],
    ['gear', /\b(gear|cog|sprocket)\b/],
  ];
  return choices.find(([, pattern]) => pattern.test(text))?.[0] || 'concept';
}

function buildLocalConcept(prompt, title, type = detectConceptType(prompt)) {
  const text = prompt.toLowerCase();
  const palette = [
    [/\bred\b/, 0xd94843], [/\bblue\b/, 0x4289d2], [/\bgreen\b/, 0x52a879],
    [/\byellow\b/, 0xe0b342], [/\bwhite\b/, 0xe7ebe8], [/\bblack\b/, 0x20282d],
    [/\bpurple\b/, 0x915cc7], [/\borange\b/, 0xe47737], [/\bpink\b/, 0xd96b97],
    [/\bwood(en)?\b/, 0x8b5a36],
  ];
  const color = palette.find(([pattern]) => pattern.test(text))?.[1] || 0x4ba9a1;
  const body = conceptMaterial(color);
  const trim = materials.bright;
  const dark = materials.dark;
  const glass = conceptMaterial(0x17333a, 0.45, 0.2);
  const glow = materials.glow;
  const organRed = conceptMaterial(0xc4494c, 0.08, 0.78);
  const organPink = conceptMaterial(0xd8787c, 0.08, 0.8);
  const organBrown = conceptMaterial(0x895143, 0.06, 0.86);

  if (type === 'human-body') {
    const shell = new THREE.MeshStandardMaterial({ color: 0x87b9b5, roughness: 0.5, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const bone = conceptMaterial(0xd2c9ad, 0.08, 0.82);
    addConceptPart('body-outline', 'Transparent body outline', [0, 0.05, 0], [0, 0.1, -0.7], 'Cutaway silhouette showing the major structures inside; not a medical model.', (group) => {
      addConceptSphere(group, 0.3, [0, 1.35, 0], shell);
      addConceptSphere(group, 0.5, [0, 0.55, 0], shell);
      addConceptSphere(group, 0.36, [0, -0.02, 0], shell);
      for (const side of [-1, 1]) {
        addCylinder(group, 0.12, 0.72, [side * 0.61, 0.45, 0], shell, [0, 1, 0]);
        addCylinder(group, 0.1, 0.66, [side * 0.62, -0.45, 0], shell, [0, 1, 0]);
        addCylinder(group, 0.15, 0.72, [side * 0.25, -0.95, 0], shell, [0, 1, 0]);
      }
    });
    addConceptPart('skull', 'Skull and jaw', [0, 0, 0], [0, 0.65, 0.3], 'Simplified skull, jaw, and eye openings.', (group) => {
      addConceptSphere(group, 0.31, [0, 0.1, 0], bone);
      addBox(group, [0.3, 0.15, 0.24], [0, -0.19, 0.11], bone, false);
      for (const x of [-0.12, 0.12]) addConceptSphere(group, 0.065, [x, 0.08, 0.25], dark);
      addCylinder(group, 0.035, 0.23, [0, 0.05, 0.29], bone, [0, 1, 0], 16);
    });
    addConceptPart('spine', 'Spine and vertebrae', [0, 0.15, -0.12], [0, 0.25, -0.35], 'A row of stylized vertebrae running from the neck to the pelvis.', (group) => {
      for (let index = 0; index < 16; index++) {
        const y = 0.98 - index * 0.11;
        addConceptSphere(group, index < 7 ? 0.055 : 0.07, [0, y, 0], bone);
      }
      addConceptSphere(group, 0.12, [0, 0.06, 0], bone);
    });
    addConceptPart('rib-cage', 'Rib cage', [0, 0.33, 0], [0, 0.5, 0.1], 'Paired curved ribs protect the chest cavity in this simplified cutaway.', (group) => {
      for (let level = 0; level < 7; level++) {
        const y = 0.75 - level * 0.13;
        for (const side of [-1, 1]) {
          addTube(group, [[0, y, 0], [side * 0.24, y + 0.04, 0.12], [side * 0.43, y - 0.03, 0.12], [side * 0.48, y - 0.12, 0]], 0.025, bone);
        }
      }
    });
    addConceptPart('organs', 'Heart, lungs, and abdominal organs', [0, 0.25, 0.08], [0.2, 0.45, 0.55], 'Major organ forms are placed for learning context; shapes and locations are illustrative.', (group) => {
      addConceptSphere(group, 0.2, [-0.18, 0.38, 0.08], organPink);
      addConceptSphere(group, 0.2, [0.18, 0.38, 0.08], organPink);
      addConceptSphere(group, 0.14, [0, 0.34, 0.2], organRed);
      addConceptSphere(group, 0.24, [0.18, -0.05, 0.02], organBrown);
      addConceptSphere(group, 0.19, [-0.13, -0.23, 0.06], organPink);
      const intestine = new THREE.Mesh(new THREE.TorusKnotGeometry(0.17, 0.05, 80, 8, 2, 3), organPink.clone());
      intestine.scale.set(1.15, 0.8, 0.72); intestine.position.set(0, -0.38, 0.1); group.add(intestine);
    });
    addConceptPart('pelvis', 'Pelvis', [0, -0.52, 0], [0, -0.35, 0.2], 'Simplified pelvic girdle joining the spine to both legs.', (group) => {
      addConceptSphere(group, 0.28, [0, 0, 0], bone);
      for (const side of [-1, 1]) addTube(group, [[0, 0.08, 0], [side * 0.24, 0.02, 0.12], [side * 0.34, -0.22, 0.06], [side * 0.2, -0.3, 0]], 0.075, bone);
    });
    addConceptPart('arms', 'Arms and hands', [0, 0, 0], [0.9, 0, 0], 'Upper arms, forearms, and simple hand shapes.', (group) => {
      for (const side of [-1, 1]) {
        addCylinder(group, 0.09, 0.48, [side * 0.48, 0.48, 0], bone, [side * 0.4, -1, 0]);
        addConceptSphere(group, 0.09, [side * 0.69, 0.22, 0], bone);
        addCylinder(group, 0.075, 0.42, [side * 0.75, -0.02, 0], bone, [side * 0.15, -1, 0]);
        addConceptSphere(group, 0.105, [side * 0.79, -0.25, 0.02], bone);
        for (let finger = 0; finger < 4; finger++) addCylinder(group, 0.018, 0.12, [side * (0.7 + finger * 0.055), -0.33, 0.05], bone, [0, -1, 0], 12);
      }
    });
    addConceptPart('legs', 'Legs and feet', [0, -0.95, 0], [0, -0.8, 0], 'Stylized thigh, lower-leg, ankle, and foot bone groups.', (group) => {
      for (const side of [-1, 1]) {
        addCylinder(group, 0.105, 0.63, [side * 0.21, 0.23, 0], bone, [0, -1, 0]);
        addConceptSphere(group, 0.09, [side * 0.21, -0.11, 0.02], bone);
        addCylinder(group, 0.075, 0.63, [side * 0.21, -0.42, 0.02], bone, [0, -1, 0]);
        addBox(group, [0.17, 0.12, 0.38], [side * 0.21, -0.81, 0.16], bone, false);
      }
    });
    addConceptPart('circulation', 'Heart and major blood vessels', [0, 0.08, 0.13], [0.65, 0.4, 0.5], 'Large vessel paths connect the heart region with the limbs; not a complete vascular map.', (group) => {
      addTube(group, [[0, 0.62, 0.1], [0, 0.34, 0.12], [0, -0.28, 0.1], [0, -0.72, 0.08]], 0.045, organRed);
      for (const side of [-1, 1]) {
        addTube(group, [[0, 0.38, 0.12], [side * 0.3, 0.45, 0.12], [side * 0.7, 0.1, 0.08], [side * 0.78, -0.3, 0.08]], 0.025, organRed);
        addTube(group, [[0, -0.55, 0.08], [side * 0.18, -0.73, 0.1], [side * 0.22, -1.2, 0.08]], 0.025, materials.bright);
      }
    });
    addConceptPart('nervous-system', 'Brain and spinal nerves', [0, 0.58, -0.1], [0.4, 0.5, -0.4], 'A simplified brain and branching nerve paths; small nerves are omitted.', (group) => {
      addConceptSphere(group, 0.2, [0, 0.83, 0.02], materials.glow);
      addTube(group, [[0, 0.67, 0.02], [0, 0.36, 0.03], [0, -0.15, 0.02], [0, -0.65, 0.02]], 0.035, materials.glow);
      for (const side of [-1, 1]) {
        addTube(group, [[0, 0.43, 0.02], [side * 0.35, 0.33, 0.04], [side * 0.74, -0.1, 0.02]], 0.02, materials.glow);
        addTube(group, [[0, -0.32, 0.02], [side * 0.19, -0.64, 0.02], [side * 0.23, -1.13, 0.02]], 0.02, materials.glow);
      }
    });
  } else if (type === 'dam') {
    const water = new THREE.MeshStandardMaterial({ color: 0x277f98, roughness: 0.22, metalness: 0.28, transparent: true, opacity: 0.68 });
    addConceptPart('reservoir', 'Reservoir', [0, 0.7, -0.65], [0, 0.75, -0.65], 'Upstream reservoir surface and water volume; capacity and water level are illustrative.', (group) => {
      addBox(group, [2.35, 0.12, 1.25], [0, 0, 0], water, false);
      for (let index = 0; index < 5; index++) addTube(group, [[-0.95 + index * 0.42, 0.09, -0.46], [-0.75 + index * 0.42, 0.1, 0.05]], 0.012, materials.bright);
    });
    addConceptPart('dam-wall', 'Concrete dam wall', [0, 0.05, 0], [0, 0.25, 0], 'Main gravity-style wall block, drawn schematically and without site-specific dimensions.', (group) => {
      addBox(group, [2.35, 1.25, 0.5], [0, 0, 0], body);
      addBox(group, [2.05, 0.1, 0.58], [0, 0.68, 0], trim, false);
      for (const x of [-0.75, 0, 0.75]) addBox(group, [0.035, 1.1, 0.52], [x, 0, 0], dark, false);
    });
    addConceptPart('abutments', 'Side abutments and valley', [0, -0.04, 0], [1.05, 0, 0.3], 'Simplified valley sides that support and connect to the dam structure.', (group) => {
      for (const side of [-1, 1]) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), materials.case.clone());
        rock.scale.set(1.2, 1.4, 1.05); rock.position.set(side * 1.28, 0.2, -0.05); rock.castShadow = true; group.add(rock);
      }
    });
    addConceptPart('spillway', 'Spillway and gates', [0, 0.14, 0.3], [0.2, 0.7, 0.45], 'Overflow gates and a simplified downstream discharge path.', (group) => {
      addBox(group, [1.55, 0.1, 0.65], [0, 0.56, 0.2], trim, false);
      for (let gate = 0; gate < 4; gate++) addBox(group, [0.11, 0.42, 0.18], [-0.58 + gate * 0.39, 0.29, 0.24], dark, false);
      for (const x of [-0.58, -0.19, 0.2, 0.59]) addTube(group, [[x, 0.08, 0.48], [x + 0.1, -0.15, 0.78], [x + 0.18, -0.4, 1.08]], 0.045, water);
    });
    addConceptPart('intake', 'Intake tower and screens', [-0.73, 0.31, -0.3], [0, 0.65, -0.4], 'Water intake tower and coarse screen bars.', (group) => {
      addCylinder(group, 0.22, 0.9, [0, 0.18, 0], trim, [0, 1, 0], 28);
      for (let index = 0; index < 6; index++) addBox(group, [0.025, 0.42, 0.025], [-0.14 + index * 0.056, -0.1, 0.2], dark, false);
      addBox(group, [0.48, 0.06, 0.48], [0, 0.66, 0], dark, false);
    });
    addConceptPart('penstocks', 'Penstocks and valves', [0.42, -0.15, 0.28], [0.8, -0.2, 0.4], 'Pressure conduits from the intake toward the powerhouse; routing is schematic.', (group) => {
      for (const x of [-0.12, 0.12]) {
        addTube(group, [[x - 0.45, 0.62, -0.55], [x - 0.3, 0.2, 0.1], [x, -0.28, 0.64], [x + 0.15, -0.42, 0.88]], 0.065, materials.bright);
        addCylinder(group, 0.105, 0.07, [x, -0.31, 0.7], organRed, [0, 0, 1], 20);
      }
    });
    addConceptPart('powerhouse', 'Powerhouse', [0.68, -0.47, 0.78], [0.85, -0.4, 0.5], 'Building that houses the illustrative turbine-generator set.', (group) => {
      addBox(group, [1.0, 0.5, 0.7], [0, 0, 0], body);
      addBox(group, [0.8, 0.08, 0.75], [0, 0.3, 0], trim, false);
      addBox(group, [0.52, 0.3, 0.04], [0, -0.05, 0.37], glass, false);
      addBox(group, [0.12, 0.28, 0.05], [-0.36, -0.1, 0.38], dark, false);
    });
    addConceptPart('turbine-generator', 'Turbine and generator', [0.68, -0.49, 0.7], [0.95, -0.2, 0.7], 'Simplified runner, shaft, and generator forms. Output is not simulated.', (group) => {
      addCylinder(group, 0.22, 0.42, [-0.23, 0, 0], materials.copper, [1, 0, 0]);
      addCylinder(group, 0.18, 0.45, [0.22, 0, 0], trim, [1, 0, 0]);
      addCylinder(group, 0.08, 0.96, [0, 0, 0], dark, [1, 0, 0]);
      for (let blade = 0; blade < 7; blade++) {
        const angle = blade * Math.PI * 2 / 7;
        addBox(group, [0.06, 0.2, 0.045], [-0.34, Math.cos(angle) * 0.18, Math.sin(angle) * 0.18], materials.glow, false).rotation.x = angle;
      }
    });
    addConceptPart('tailrace', 'Tailrace and downstream flow', [0.2, -0.9, 1.1], [0.1, -0.5, 0.8], 'Water channel leaving the powerhouse and returning to the river.', (group) => {
      addBox(group, [2.3, 0.09, 0.9], [0, 0, 0], water, false);
      for (let row = 0; row < 4; row++) addTube(group, [[-0.95, 0.055, -0.25 + row * 0.16], [0.95, 0.055, -0.25 + row * 0.16]], 0.012, materials.bright);
    });
    addConceptPart('foundation', 'Foundation and bedrock', [0, -0.85, 0.1], [0, -0.8, -0.1], 'Schematic bedrock base beneath the dam and outlet structures.', (group) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.25, 1.65), materials.case.clone());
      base.position.y = -0.05; base.castShadow = true; group.add(base);
    });
    addConceptPart('transmission', 'Switchyard and transmission lines', [0.97, -0.03, -0.4], [1, 0.5, -0.5], 'Small schematic switchyard and outgoing high-voltage lines.', (group) => {
      for (const x of [-0.25, 0, 0.25]) {
        addBox(group, [0.035, 0.65, 0.035], [x, 0, 0], trim, false);
        addBox(group, [0.3, 0.035, 0.035], [x, 0.25, 0], trim, false);
      }
      addTube(group, [[0.25, 0.28, 0], [0.55, 0.38, -0.05], [0.88, 0.3, -0.1]], 0.018, materials.glow);
    });
  } else if (type === 'nuclear-reactor') {
    const vessel = conceptMaterial(0x52656b, 0.68, 0.31);
    const coolant = new THREE.MeshStandardMaterial({ color: 0x3c9da5, emissive: 0x0d4446, emissiveIntensity: 0.35, metalness: 0.36, roughness: 0.32 });
    addConceptPart('foundation', 'Containment foundation', [0, -0.8, 0], [0, -0.7, 0], 'Large structural base for the simplified plant assembly.', (group) => {
      addCylinder(group, 1.0, 0.2, [0, 0, 0], dark, [0, 1, 0], 48);
      addCylinder(group, 0.9, 0.07, [0, 0.14, 0], trim, [0, 1, 0], 48);
    });
    addConceptPart('containment', 'Containment building', [0, 0.42, 0], [0, 0.7, 0], 'A high-level containment outline; shape and wall details are schematic.', (group) => {
      addCylinder(group, 0.77, 1.2, [0, -0.1, 0], body, [0, 1, 0], 40);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.77, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), body.clone());
      dome.position.y = 0.5; dome.castShadow = true; group.add(dome);
      addBox(group, [0.3, 0.38, 0.06], [0, -0.48, 0.76], dark, false);
    });
    addConceptPart('reactor-vessel', 'Reactor pressure vessel', [0, 0.1, 0], [0.1, 0.45, 0.3], 'Illustrative pressure vessel inside containment; no plant-specific design values.', (group) => {
      addCylinder(group, 0.34, 0.95, [0, 0, 0], vessel, [0, 1, 0], 36);
      addConceptSphere(group, 0.34, [0, 0.48, 0], vessel);
      addConceptSphere(group, 0.34, [0, -0.48, 0], vessel);
      addCylinder(group, 0.24, 0.18, [0, 0.56, 0], materials.bright, [0, 1, 0], 28);
    });
    addConceptPart('reactor-core', 'Core and fuel assembly region', [0, 0.04, 0], [0, 0.15, 0.1], 'A small central core symbol; fuel assembly geometry is intentionally not represented.', (group) => {
      addCylinder(group, 0.22, 0.54, [0, 0, 0], materials.copper, [0, 1, 0], 28);
      for (let index = 0; index < 9; index++) {
        const x = (index % 3 - 1) * 0.11;
        const z = (Math.floor(index / 3) - 1) * 0.11;
        addCylinder(group, 0.025, 0.46, [x, 0.02, z], materials.glow, [0, 1, 0], 12);
      }
    });
    addConceptPart('control-rods', 'Control rod drives', [0, 0.69, 0], [0, 0.8, 0], 'Simplified drive assemblies above the vessel; operation is not animated.', (group) => {
      for (let index = 0; index < 7; index++) {
        const x = (index % 3 - 1) * 0.15;
        const z = (Math.floor(index / 3) - 1) * 0.15;
        addCylinder(group, 0.035, 0.28, [x, 0, z], trim, [0, 1, 0], 14);
        addCylinder(group, 0.055, 0.08, [x, 0.16, z], materials.copper, [0, 1, 0], 14);
      }
    });
    addConceptPart('steam-generators', 'Steam generators', [0.78, 0.12, 0], [0.85, 0.35, 0], 'Two heat-exchanger vessel forms connected to the primary loop.', (group) => {
      for (const x of [-0.2, 0.2]) {
        addCylinder(group, 0.16, 0.74, [x, 0, 0], vessel, [0, 1, 0], 24);
        addConceptSphere(group, 0.16, [x, 0.37, 0], vessel);
        addConceptSphere(group, 0.16, [x, -0.37, 0], vessel);
      }
    });
    addConceptPart('coolant-loop', 'Primary coolant loop and pumps', [0.38, -0.05, 0.15], [0.95, -0.1, 0.4], 'Schematic piping loop and pump forms; flow conditions are not simulated.', (group) => {
      for (const side of [-1, 1]) {
        addTube(group, [[0, 0.35, 0], [side * 0.35, 0.38, 0], [side * 0.56, 0.1, 0], [side * 0.3, -0.2, 0]], 0.045, coolant);
        addCylinder(group, 0.12, 0.16, [side * 0.3, -0.22, 0], materials.copper, [0, 1, 0], 20);
        addTube(group, [[side * 0.3, -0.3, 0], [side * 0.42, -0.46, 0], [0, -0.42, 0]], 0.045, coolant);
      }
    });
    addConceptPart('turbine', 'Steam turbine', [0, -0.45, 0.82], [0, -0.35, 0.8], 'A simplified turbine train outside the containment building.', (group) => {
      for (const [x, radius, length] of [[-0.38, 0.2, 0.34], [0.08, 0.15, 0.28], [0.42, 0.11, 0.2]]) addCylinder(group, radius, length, [x, 0, 0], trim, [1, 0, 0], 28);
      addCylinder(group, 0.045, 1.05, [0.08, 0, 0], dark, [1, 0, 0], 18);
    });
    addConceptPart('generator', 'Electrical generator', [0.7, -0.43, 0.82], [0.95, -0.2, 0.7], 'Generator casing linked to the turbine shaft; electrical output is not simulated.', (group) => {
      addCylinder(group, 0.28, 0.45, [0, 0, 0], body, [1, 0, 0], 32);
      addCylinder(group, 0.18, 0.08, [0.25, 0, 0], materials.glow, [1, 0, 0], 24);
      for (let index = 0; index < 8; index++) addBox(group, [0.03, 0.48, 0.07], [-0.1, 0, -0.23 + index * 0.065], trim, false);
    });
    addConceptPart('condenser', 'Condenser and feedwater', [0.3, -0.85, 0.8], [0.35, -0.75, 0.7], 'A condenser block and return line linking the secondary cycle at a high level.', (group) => {
      addBox(group, [0.75, 0.32, 0.5], [0, 0, 0], vessel);
      for (let index = 0; index < 6; index++) addTube(group, [[-0.28 + index * 0.11, -0.12, -0.2], [-0.28 + index * 0.11, 0.12, 0.2]], 0.018, materials.glow);
    });
    addConceptPart('cooling', 'Cooling towers and heat rejection', [-0.92, -0.38, 0], [-1, -0.3, -0.35], 'Two stylized cooling towers show heat rejection; they are not to scale.', (group) => {
      for (const x of [-0.2, 0.2]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.9, 32, 1, true), materials.case.clone());
        tower.position.set(x, 0, 0); tower.castShadow = true; group.add(tower);
        addBox(group, [0.45, 0.06, 0.45], [x, -0.45, 0], trim, false);
        const steam = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 12), new THREE.MeshBasicMaterial({ color: 0x8ae5de, transparent: true, opacity: 0.25 }));
        steam.scale.set(1, 1.45, 1); steam.position.set(x, 0.62, 0); group.add(steam);
      }
    });
  } else if (type === 'car') {
    addConceptPart('body', 'Body shell', [0, 0.05, 0], [0, 0.4, 0], 'Main body and lower chassis.', (group) => {
      addBox(group, [2.5, 0.46, 1.2], [0, -0.18, 0], body);
      addBox(group, [1.14, 0.08, 1.05], [0, -0.44, 0], dark, false);
      addBox(group, [0.36, 0.17, 0.42], [1.28, -0.06, 0], trim, false);
    });
    addConceptPart('cabin', 'Cabin and windows', [0, 0.22, 0], [0, 0.8, 0], 'Raised roof and dark window panels.', (group) => {
      addBox(group, [1.32, 0.66, 1.02], [-0.1, 0.39, 0], body);
      addBox(group, [1.12, 0.43, 1.045], [-0.12, 0.43, 0], glass, false);
      addBox(group, [1.3, 0.07, 1.05], [-0.1, 0.77, 0], body, false);
    });
    addConceptPart('wheels', 'Four wheels', [0, 0, 0], [0, -0.7, 0], 'Four wheels with simple hub details.', (group) => {
      for (const x of [-0.82, 0.82]) for (const z of [-0.67, 0.67]) {
        addCylinder(group, 0.32, 0.2, [x, -0.43, z], dark, [0, 0, 1], 32);
        addCylinder(group, 0.16, 0.215, [x, -0.43, z * 1.01], trim, [0, 0, 1], 24);
      }
    });
    addConceptPart('lights', 'Lights and trim', [0, 0, 0], [1.1, 0, 0], 'Headlights and accent trim.', (group) => {
      for (const z of [-0.4, 0.4]) {
        addConceptSphere(group, 0.09, [1.27, -0.12, z], glow);
        addBox(group, [0.2, 0.09, 0.08], [-1.27, -0.15, z], trim, false);
      }
    });
  } else if (type === 'chair') {
    addConceptPart('seat', 'Seat', [0, 0, 0], [0, 0.45, 0], 'Seat platform and cushion.', (group) => {
      addBox(group, [1.22, 0.2, 1.1], [0, 0, 0], body);
      addBox(group, [1.12, 0.1, 1.0], [0, 0.15, 0], trim, false);
    });
    addConceptPart('back', 'Back rest', [0, 0, 0], [0, 0.75, -0.25], 'Tall chair back.', (group) => {
      addBox(group, [1.18, 1.18, 0.16], [0, 0.65, -0.48], body);
    });
    addConceptPart('legs', 'Four legs', [0, 0, 0], [0, -0.7, 0], 'Four supporting legs.', (group) => {
      for (const x of [-0.48, 0.48]) for (const z of [-0.39, 0.39]) addBox(group, [0.13, 0.9, 0.13], [x, -0.54, z], trim, false);
    });
  } else if (type === 'table') {
    addConceptPart('top', 'Table top', [0, 0, 0], [0, 0.5, 0], 'Flat tabletop.', (group) => addBox(group, [2, 0.18, 1.3], [0, 0.45, 0], body));
    addConceptPart('supports', 'Legs and frame', [0, 0, 0], [0, -0.8, 0], 'Supporting legs and frame.', (group) => {
      for (const x of [-0.78, 0.78]) for (const z of [-0.48, 0.48]) addBox(group, [0.13, 1.2, 0.13], [x, -0.23, z], trim, false);
      addBox(group, [1.7, 0.09, 0.09], [0, -0.28, 0], dark, false);
    });
  } else if (type === 'lamp') {
    addConceptPart('base', 'Base', [0, -0.55, 0], [0, -0.4, 0], 'Weighted round base.', (group) => {
      addCylinder(group, 0.55, 0.16, [0, 0, 0], body, [0, 1, 0], 48);
      addCylinder(group, 0.32, 0.06, [0, 0.1, 0], trim, [0, 1, 0], 40);
    });
    addConceptPart('arm', 'Stem and arm', [0, 0, 0], [0.6, 0.15, 0], 'Simple upright lamp stem.', (group) => {
      addCylinder(group, 0.065, 1.38, [0, 0.16, 0], trim, [0, 1, 0]);
      addCylinder(group, 0.07, 0.72, [0.25, 0.88, 0], body, [1, 0, 0]);
    });
    addConceptPart('shade', 'Shade', [0, 0.9, 0], [0, 0.7, 0], 'Wide light shade and diffuser.', (group) => {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.56, 36, 1, true), body.clone());
      shade.position.set(0.58, 0.23, 0); shade.castShadow = true; group.add(shade);
      addCylinder(group, 0.45, 0.035, [0.58, -0.06, 0], glow, [0, 1, 0], 36);
    });
  } else if (type === 'mug') {
    addConceptPart('cup', 'Cup body', [0, 0, 0], [0, 0.1, 0], 'Open cup body.', (group) => {
      addCylinder(group, 0.5, 1.05, [0, 0, 0], body, [0, 1, 0], 44);
      addCylinder(group, 0.38, 0.025, [0, 0.52, 0], dark, [0, 1, 0], 44);
    });
    addConceptPart('handle', 'Handle', [0.49, 0, 0], [0.8, 0, 0], 'Loop handle.', (group) => {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 14, 32), body.clone());
      handle.rotation.y = Math.PI / 2; handle.position.set(0.02, 0, 0); group.add(handle);
    });
  } else if (type === 'bottle') {
    addConceptPart('bottle', 'Bottle body', [0, 0, 0], [0, 0.25, 0], 'Main bottle container.', (group) => addCylinder(group, 0.43, 1.3, [0, -0.1, 0], body, [0, 1, 0], 40));
    addConceptPart('neck', 'Neck and cap', [0, 0.68, 0], [0, 0.7, 0], 'Neck and screw cap.', (group) => {
      addCylinder(group, 0.2, 0.3, [0, 0, 0], body, [0, 1, 0], 32);
      addCylinder(group, 0.23, 0.18, [0, 0.23, 0], trim, [0, 1, 0], 32);
    });
  } else if (type === 'phone') {
    addConceptPart('phone-body', 'Phone body', [0, 0, 0], [0, 0, 0.35], 'Slim rounded phone casing.', (group) => addBox(group, [1.05, 0.12, 1.95], [0, 0, 0], body));
    addConceptPart('screen', 'Screen', [0, 0.07, 0], [0, 0.25, 0], 'Front display surface.', (group) => {
      addBox(group, [0.91, 0.025, 1.68], [0, 0, 0], glass, false);
      addBox(group, [0.24, 0.03, 0.025], [0, 0, 0.82], glow, false);
    });
    addConceptPart('camera', 'Camera and controls', [0, 0.09, -0.68], [0, 0.5, -0.2], 'Camera lenses and side buttons.', (group) => {
      addConceptSphere(group, 0.07, [-0.34, 0.01, 0], dark);
      addConceptSphere(group, 0.07, [-0.16, 0.01, 0], dark);
      addBox(group, [0.05, 0.11, 0.23], [0.54, 0, 0.1], trim, false);
    });
  } else if (type === 'laptop') {
    addConceptPart('base', 'Keyboard base', [0, 0, 0], [0, -0.3, 0], 'Keyboard deck and lower case.', (group) => {
      addBox(group, [1.85, 0.12, 1.2], [0, -0.42, 0], body);
      for (let row = 0; row < 3; row++) for (let key = 0; key < 9; key++) addBox(group, [0.12, 0.018, 0.09], [-0.72 + key * 0.18, -0.345, -0.25 + row * 0.16], trim, false);
    });
    addConceptPart('display', 'Display', [0, 0, -0.52], [0, 0.7, 0], 'Upright display panel.', (group) => {
      addBox(group, [1.85, 1.25, 0.1], [0, 0.15, 0], body);
      addBox(group, [1.65, 1.05, 0.025], [0, 0.15, 0.065], glass, false);
      addBox(group, [1.4, 0.03, 0.035], [0, 0.17, 0.09], glow, false);
    });
  } else if (type === 'house') {
    addConceptPart('walls', 'Main structure', [0, 0, 0], [0, 0, 0], 'Simple house walls.', (group) => {
      addBox(group, [1.8, 1.35, 1.55], [0, -0.1, 0], body);
      addBox(group, [0.4, 0.82, 0.055], [0, -0.37, 0.8], trim, false);
    });
    addConceptPart('roof', 'Roof', [0, 0.74, 0], [0, 0.8, 0], 'Simple pitched roof form.', (group) => {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.28, 0.9, 4), materials.copper.clone());
      roof.rotation.y = Math.PI / 4; roof.position.y = 0.08; roof.castShadow = true; group.add(roof);
    });
    addConceptPart('windows', 'Windows', [0, 0, 0], [0.7, 0.3, 0.5], 'Front window panels.', (group) => {
      for (const x of [-0.56, 0.56]) {
        addBox(group, [0.43, 0.43, 0.04], [x, 0.12, 0.8], glass, false);
        addBox(group, [0.46, 0.045, 0.06], [x, 0.12, 0.82], trim, false);
        addBox(group, [0.045, 0.46, 0.06], [x, 0.12, 0.82], trim, false);
      }
    });
  } else if (type === 'tree') {
    addConceptPart('trunk', 'Trunk', [0, 0, 0], [0, -0.4, 0], 'Central trunk or stem.', (group) => addCylinder(group, 0.16, 1.25, [0, -0.35, 0], materials.copper, [0, 1, 0], 24));
    addConceptPart('canopy', 'Leaves', [0, 0.55, 0], [0, 0.7, 0], 'Leaf canopy built from rounded clusters.', (group) => {
      for (const [x, y, z, radius] of [[0, 0.2, 0, 0.56], [-0.38, -0.06, 0.02, 0.42], [0.36, -0.08, -0.04, 0.43], [0, -0.18, 0.3, 0.4]]) addConceptSphere(group, radius, [x, y, z], body);
    });
  } else if (type === 'robot') {
    addConceptPart('torso', 'Torso', [0, 0, 0], [0, 0, 0], 'Central robot body.', (group) => {
      addBox(group, [0.9, 1.0, 0.5], [0, 0, 0], body);
      addBox(group, [0.48, 0.22, 0.04], [0, 0.16, 0.28], glow, false);
    });
    addConceptPart('head', 'Head', [0, 0.78, 0], [0, 0.7, 0], 'Head and glowing eyes.', (group) => {
      addBox(group, [0.76, 0.55, 0.55], [0, 0.05, 0], trim);
      for (const x of [-0.18, 0.18]) addConceptSphere(group, 0.07, [x, 0.07, 0.3], glow);
    });
    addConceptPart('arms', 'Arms', [0, 0, 0], [0.75, 0, 0], 'Two simple articulated arms.', (group) => {
      for (const x of [-0.65, 0.65]) {
        addCylinder(group, 0.12, 0.76, [x, 0, 0], trim, [0, 1, 0], 24);
        addConceptSphere(group, 0.16, [x, -0.42, 0], body);
      }
    });
    addConceptPart('legs', 'Legs', [0, -0.85, 0], [0, -0.7, 0], 'Two supporting legs and feet.', (group) => {
      for (const x of [-0.25, 0.25]) {
        addBox(group, [0.2, 0.72, 0.22], [x, -0.15, 0], body, false);
        addBox(group, [0.32, 0.16, 0.45], [x, -0.58, 0.1], trim, false);
      }
    });
  } else if (type === 'gear') {
    addConceptPart('gear', 'Gear wheel', [0, 0, 0], [0, 0.2, 0], 'Toothed gear body.', (group) => {
      addCylinder(group, 0.68, 0.22, [0, 0, 0], body, [0, 1, 0], 48);
      for (let index = 0; index < 12; index++) {
        const angle = index * Math.PI / 6;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.18), body.clone());
        tooth.position.set(Math.cos(angle) * 0.7, 0, Math.sin(angle) * 0.7); tooth.rotation.y = -angle; group.add(tooth);
      }
      addCylinder(group, 0.23, 0.27, [0, 0, 0], trim, [0, 1, 0], 36);
    });
  } else if (type === 'bicycle' || type === 'motorcycle') {
    const scale = type === 'motorcycle' ? 0.92 : 1;
    addConceptPart('wheels', 'Wheels', [0, 0, 0], [0, -0.5, 0], 'Two wheels and hubs.', (group) => {
      for (const x of [-0.95, 0.95]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.53 * scale, 0.07, 12, 40), dark.clone());
        wheel.rotation.y = Math.PI / 2; wheel.position.set(x, -0.52, 0); group.add(wheel);
        addCylinder(group, 0.09, 0.14, [x, -0.52, 0], trim, [1, 0, 0], 20);
      }
    });
    addConceptPart('frame', type === 'motorcycle' ? 'Frame and tank' : 'Frame', [0, 0, 0], [0, 0.3, 0], 'Main frame and central body.', (group) => {
      addTube(group, [[-0.95, -0.52, 0], [-0.35, -0.1, 0], [0.2, -0.52, 0], [0.95, -0.52, 0]], 0.07, body);
      addTube(group, [[-0.35, -0.1, 0], [0.4, 0.1, 0], [0.95, -0.52, 0]], 0.065, trim);
      if (type === 'motorcycle') addBox(group, [0.65, 0.32, 0.42], [0.15, 0.16, 0], body);
      else addBox(group, [0.5, 0.08, 0.25], [-0.05, 0.22, 0], dark, false);
    });
    addConceptPart('controls', 'Seat and controls', [0, 0.2, 0], [0.65, 0.6, 0], 'Seat and handlebar details.', (group) => {
      addBox(group, [0.55, 0.12, 0.34], [-0.48, 0.05, 0], dark, false);
      addCylinder(group, 0.035, 0.65, [0.72, 0.13, 0], trim, [1, 0, 0], 18);
    });
  } else if (type === 'airplane') {
    addConceptPart('fuselage', 'Fuselage', [0, 0, 0], [0.2, 0, 0], 'Long central fuselage.', (group) => {
      addCylinder(group, 0.23, 2.7, [0, 0, 0], body, [1, 0, 0], 32);
      addConceptSphere(group, 0.23, [1.42, 0, 0], body);
    });
    addConceptPart('wings', 'Wings', [0, 0, 0], [0, 0.6, 0], 'Main wings and tail plane.', (group) => {
      addBox(group, [0.75, 0.09, 2.35], [-0.1, 0, 0], trim, false);
      addBox(group, [0.48, 0.07, 0.8], [-1.06, 0.03, 0], body, false);
    });
    addConceptPart('tail', 'Tail fin', [0, 0, 0], [-0.8, 0.5, 0], 'Vertical tail fin.', (group) => addBox(group, [0.48, 0.5, 0.08], [-1.08, 0.25, 0], body, false));
  } else {
    addConceptPart('base', 'Base form', [0, -0.65, 0], [0, -0.4, 0], 'Lower support shape inferred from the description.', (group) => {
      addCylinder(group, 0.8, 0.22, [0, 0, 0], dark, [0, 1, 0], 40);
      addBox(group, [0.65, 0.18, 0.65], [0, 0.18, 0], trim, false);
    });
    addConceptPart('body', 'Main form', [0, 0.15, 0], [0, 0.1, 0], 'Central concept shape, based on the words in the prompt.', (group) => {
      const main = new THREE.Mesh(new THREE.CapsuleGeometry(0.43, 0.78, 8, 18), body.clone());
      main.position.y = 0.05; main.castShadow = true; group.add(main);
      addBox(group, [1.0, 0.18, 0.7], [0, -0.3, 0], body, false);
    });
    addConceptPart('top', 'Upper detail', [0, 0.88, 0], [0, 0.75, 0], 'Upper detail form for an editable concept.', (group) => {
      addConceptSphere(group, 0.34, [0, 0, 0], glow);
      for (let index = 0; index < 4; index++) {
        const angle = index * Math.PI / 2;
        addCylinder(group, 0.08, 0.54, [Math.cos(angle) * 0.48, -0.2, Math.sin(angle) * 0.48], trim, [0, 1, 0], 18);
      }
    });
  }

  for (const group of geometryById.values()) group.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return type;
}

function clearForNewGeneratedModel() {
  if (handTracking) stopHandTracking(false);
  showHowPanel(false);
  closePartView();
  setMotion(false);
  clearObjectAudio();
  clearModelRoot();
  modelRoot.position.set(0, 0, 0);
  modelRoot.rotation.set(0, 0, 0);
  modelRoot.scale.setScalar(1);
  geometryById.clear();
  components.length = 0;
  pistonSliders.length = 0;
  importedFile = null;
  modelMixer = null;
  modelActions = [];
  hologramEnabled = false;
  hologramMix = 0;
  hologramReady = false;
  partDetailMode = false;
  detailVisibility = null;
  xrayEnabled = false;
  exploded = false;
  explosionAmount = 0;
  $('#hologramButton').classList.remove('active');
  $('#hologramButton span').textContent = 'Hologram';
  experience.classList.remove('hologram-view', 'pepper-ghost');
  pepperGhostEnabled = false;
  pepperCanvas.classList.add('hidden');
  $('#xrayButton').classList.remove('active');
  $('#explodeButton').classList.remove('active');
  $('#explodeButton span').textContent = 'Explode';
}

function generateLocalObject(prompt, requestedName = '') {
  const cleanPrompt = prompt.trim();
  const conceptText = `${requestedName} ${cleanPrompt}`.trim();
  if (!conceptText) {
    $('#referenceStatus').textContent = 'Add an object name first.';
    $('#projectBriefInput').focus();
    return;
  }
  const type = detectConceptType(conceptText);
  const displayName = requestedName.trim() || (type === 'concept' ? cleanPrompt.replace(/^(a|an|the)\s+/i, '').split(/\s+/).slice(0, 5).join(' ') : ({ 'human-body': 'Human body', 'nuclear-reactor': 'Nuclear reactor' }[type] || type));
  const title = displayName.slice(0, 32).replace(/^\w/, (character) => character.toUpperCase()) || 'New object';
  projectInfo = { name: title, notes: cleanPrompt, generator: 'local-procedural', category: type, soundKey: inferSoundKey(title + ' ' + cleanPrompt) };
  projectAnalysis = null;
  clearForNewGeneratedModel();
  modelRoot.name = title;
  buildLocalConcept(conceptText, title, type);
  selectedId = components[0]?.id || 'full-engine';
  $('#emptyProject').classList.add('hidden');
  $('#sceneTitle').textContent = title.toUpperCase();
  $('#sceneTitle').dataset.imported = 'true';
  $('#sceneType').textContent = 'LOCAL PREVIEW';
  $('#sceneSubtitle').textContent = 'Local procedural concept · approximate geometry';
  setModelReady(true);
  updatePartCount();
  updateSelection();
  focusModel();
  syncSoundButton();
  closeProjectDialog();
  updateStatus('Preview ready', 'Free local concept · editable and gesture-ready');
  showToast('Free 3D preview ready · ' + type);
}

function buildGeminiStudy(result, name, description, imageDataUrl = null) {
  const title = (name.trim() || result.subject || 'New object').slice(0, 32);
  const type = detectConceptType(`${title} ${description}`);
  const palette = [0x4ba9a1, 0x448ab2, 0xb47a4d, 0x6d8b6a, 0x9680b8, 0xb39955, 0x57939f, 0xb16865];
  projectInfo = { name: title, notes: description, generator: 'gemini-research', category: result.category || type, soundKey: result.sound_key || inferSoundKey(title + ' ' + description), sources: result.sources || [], imageDataUrl };
  rememberRecentStudy({ name: title, description, result });
  projectAnalysis = result;
  clearForNewGeneratedModel();
  modelRoot.name = title;

  for (const [index, item] of (result.components || []).slice(0, 16).entries()) {
    const id = `research-${index}-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`;
    const position = (item.position || [0, 0, 0]).map((value) => THREE.MathUtils.clamp(Number(value) || 0, -1.8, 1.8));
    const dimensions = (item.dimensions || [0.5, 0.5, 0.5]).map((value) => THREE.MathUtils.clamp(Math.abs(Number(value) || 0.5), 0.08, 1.8));
    const direction = new THREE.Vector3(...position);
    if (direction.lengthSq() < 0.06) direction.set(Math.cos(index * 2.3), Math.sin(index * 1.7), index % 2 ? 0.4 : -0.4);
    direction.normalize().multiplyScalar(0.8);
    const material = conceptMaterial(palette[index % palette.length], 0.24, 0.37);
    addPart(id, item.name, direction.toArray(), (group) => {
      let mesh;
      if (item.geometry === 'sphere') {
        mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 20), material.clone());
        mesh.scale.set(dimensions[0] / 2, dimensions[1] / 2, dimensions[2] / 2);
      } else if (item.geometry === 'cylinder') {
        mesh = addCylinder(group, 0.5, 1, [0, 0, 0], material, [0, 1, 0], 32);
        mesh.scale.set(dimensions[0], dimensions[1], dimensions[2]);
      } else if (item.geometry === 'torus') {
        mesh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.16, 14, 36), material.clone());
        mesh.scale.set(dimensions[0], dimensions[1], dimensions[2]);
      } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), material.clone());
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (mesh.parent !== group) group.add(mesh);
    }, (item.description || 'AI researched object component.') + ` (${item.provenance || 'inferred'} · ${Math.round((item.confidence || 0) * 100)}% confidence)`, position, item.sound_key);
    const part = components[components.length - 1];
    part.source = result.sources?.length ? 'Gemini research · Google Search' : 'Gemini-assisted object study';
    part.dimensions = 'Normalized concept scale';
    part.materials = 'Illustrative study material';
    part.accuracy = 'Illustrative geometry · source links describe the object';
    part.sources = result.sources || [];
  }

  if (!components.length) throw new Error('Gemini did not return any parts for this object.');
  selectedId = components[0].id;
  $('#emptyProject').classList.add('hidden');
  $('#sceneTitle').textContent = title.toUpperCase();
  $('#sceneTitle').dataset.imported = 'true';
  $('#sceneType').textContent = 'AI STUDY';
  $('#sceneSubtitle').textContent = 'Source-researched details · illustrative 3D geometry';
  setModelReady(true);
  updatePartCount();
  updateSelection();
  focusModel();
  syncSoundButton();
  closeProjectDialog();
  updateStatus('Research study ready', result.sources?.length ? `${result.sources.length} cited sources · geometry is illustrative` : 'Gemini returned no citations · geometry is illustrative');
  showToast('Object study ready · ' + components.length + ' interactive parts');
}

function showReferenceImage(source, label) {
  if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
  referencePreviewUrl = source.startsWith('blob:') ? source : null;
  $('#objectImagePreview').src = source;
  $('#objectImagePreview').classList.remove('hidden');
  $('#removeReferenceImageButton').classList.remove('hidden');
  $('#referenceFileLabel').textContent = label;
}

function removeReferenceImage() {
  referenceFiles = [];
  generatedReferenceImage = null;
  if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
  referencePreviewUrl = null;
  $('#referenceFilesInput').value = '';
  $('#objectImagePreview').removeAttribute('src');
  $('#objectImagePreview').classList.add('hidden');
  $('#removeReferenceImageButton').classList.add('hidden');
  $('#referenceFileLabel').textContent = 'Upload one, or Gemini will make one when you create.';
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

async function generateReferenceImage() {
  const name = $('#projectNameInput').value.trim();
  const description = $('#projectBriefInput').value.trim();
  if (!name) {
    $('#referenceStatus').textContent = 'Add an object name before generating its image.';
    $('#projectNameInput').focus();
    return;
  }
  const button = $('#generateReferenceImageButton');
  button.disabled = true;
  $('#generateObjectButton').disabled = true;
  button.textContent = 'Generating…';
  $('#referenceStatus').textContent = 'Sending the object name and description to Gemini Image…';
  try {
    const response = await fetch('/api/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || 'Gemini image generation is unavailable.');
    generatedReferenceImage = `data:${data.mime_type};base64,${data.data}`;
    referenceFiles = [];
    $('#referenceFilesInput').value = '';
    showReferenceImage(generatedReferenceImage, 'Gemini generated this visual reference.');
    $('#referenceStatus').textContent = 'Reference image generated. It will be sent with the object details when you create the study.';
  } catch (error) {
    $('#referenceStatus').textContent = error.message || 'Could not generate the reference image.';
  } finally {
    button.disabled = false;
    $('#generateObjectButton').disabled = false;
    button.textContent = 'Generate image';
  }
}

async function createObjectFromForm() {
  const name = $('#projectNameInput').value.trim();
  const description = $('#projectBriefInput').value.trim();
  if (!name) {
    $('#referenceStatus').textContent = 'Add an object name first.';
    $('#projectNameInput').focus();
    return;
  }
  const button = $('#generateObjectButton');
  button.disabled = true;
  $('#generateReferenceImageButton').disabled = true;
  button.textContent = 'Researching…';
  $('#referenceStatus').textContent = 'Gemini is checking object details and preparing the interactive study…';
  const payload = new FormData();
  payload.append('name', name);
  payload.append('description', description);
  let usedGemini = false;
  let imageDataUrl = generatedReferenceImage;
  try {
    if (referenceFiles[0]) {
      payload.append('image', referenceFiles[0]);
      imageDataUrl = await fileToDataUrl(referenceFiles[0]);
    }
    else if (generatedReferenceImage) {
      const blob = await (await fetch(generatedReferenceImage)).blob();
      payload.append('image', new File([blob], 'gemini-object-reference.png', { type: blob.type || 'image/png' }));
    }
    const response = await fetch('/api/build', { method: 'POST', body: payload });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || 'Gemini research is unavailable.');
    renderAnalysis(data);
    buildGeminiStudy(data, name, description, imageDataUrl);
    usedGemini = true;
  } catch (error) {
    try {
      generateLocalObject(description || name, name);
      if (projectInfo && imageDataUrl) projectInfo.imageDataUrl = imageDataUrl;
      showToast('Gemini unavailable · local geometry is approximate');
      $('#referenceStatus').textContent = error.message || 'Gemini was unavailable; a local approximation was created.';
    } catch (localError) {
      $('#referenceStatus').textContent = localError.message || 'Could not create a local preview.';
      showToast('Could not create the local preview', true);
    }
  } finally {
    button.disabled = false;
    $('#generateReferenceImageButton').disabled = false;
    button.textContent = 'Create 3D study';
    if (usedGemini) $('#referenceStatus').textContent = 'Study ready · cited links are available when you inspect a part.';
  }
}

function updatePartCount() {
  $('#partCount').textContent = components.length + ' PARTS';
  $('#sceneStatus').classList.toggle('is-imported', !!importedFile);
  renderPartsDrawer();
}

function renderPartsDrawer() {
  const list = $('#partsList');
  const query = ($('#partSearchInput').value || '').trim().toLowerCase();
  const visible = components.filter((part) => part.name.toLowerCase().includes(query));
  $('#partsDrawerCount').textContent = `${components.length} ${components.length === 1 ? 'part' : 'parts'}`;
  list.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'parts-list-empty';
    empty.textContent = query ? 'No matching parts.' : 'This model has no named parts.';
    list.append(empty);
    return;
  }
  for (const [index, part] of visible.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.classList.toggle('active', part.id === selectedId);
    button.innerHTML = `<span>${String(index + 1).padStart(2, '0')}</span><b></b>`;
    button.querySelector('b').textContent = part.name;
    button.addEventListener('click', () => {
      openPartView(part.id);
      $('#partsDrawer').classList.add('hidden');
    });
    list.append(button);
  }
}

function updateSelection() {
  for (const [id, group] of geometryById) {
    group.traverse((object) => {
      if (object.isPoints && object.userData.isHologramPoint) {
        object.material.color.setHex(id === selectedId ? 0xffbd83 : 0xffffff);
        object.material.size = id === selectedId ? 0.014 : 0.01;
        return;
      }
      if (!object.isMesh) return;
      const selected = id === selectedId;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        if (!material?.emissive) continue;
        material.emissiveIntensity = selected ? 0.28 : 0.07;
        material.emissive.setHex(selected ? 0x0c4c4c : 0x000000);
      }
    });
  }
  const part = components.find((item) => item.id === selectedId);
  $('#selectedName').textContent = part ? part.name.toUpperCase() : (projectInfo?.generator ? projectInfo.name.toUpperCase() : (importedFile ? 'FULL MODEL' : 'FULL ENGINE'));
  $('#focusName').textContent = part ? part.name : 'Full model';
  $('#focusLabel').classList.toggle('hidden', !part || selectedId === 'full-engine' || partDetailMode);
  if (partDetailMode && part) updatePartPanel(part);
  renderPartsDrawer();
}

function updatePartPanel(part) {
  $('#partTitle').textContent = part.name;
  $('#partDescription').textContent = part.description || 'Imported component from the selected 3D model.';
  const referenceImage = $('#partReferenceImage');
  if (projectInfo?.imageDataUrl) {
    referenceImage.src = projectInfo.imageDataUrl;
    referenceImage.classList.remove('hidden');
  } else {
    referenceImage.removeAttribute('src');
    referenceImage.classList.add('hidden');
  }
  $('#partSource').textContent = part.source || 'Imported GLB';
  $('#partDimensions').textContent = part.dimensions || 'Model units unknown';
  $('#partMaterials').textContent = part.materials || 'Not named in source file';
  $('#partAccuracy').textContent = part.accuracy || 'Imported as supplied';
  $('#partAnswer').classList.add('hidden');
  $('#partAnswer').replaceChildren();
  const sources = $('#partSources');
  sources.replaceChildren();
  if (part.sources?.length) {
    const label = document.createElement('span');
    label.textContent = 'OBJECT RESEARCH LINKS · NOT GEOMETRY SOURCES';
    sources.append(label);
    for (const source of part.sources.slice(0, 4)) {
      const sourceUrl = safeSourceUrl(source.url);
      if (!sourceUrl) continue;
      const link = document.createElement('a');
      link.href = sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = source.title;
      sources.append(link);
    }
    sources.classList.remove('hidden');
  } else sources.classList.add('hidden');
}

function openPartView(id) {
  stopPartQuestion();
  const part = components.find((item) => item.id === id);
  const group = geometryById.get(id);
  if (!part || !group) return;
  showHowPanel(false);
  if (!partDetailMode) detailVisibility = new Map(components.map((item) => [item.id, geometryById.get(item.id)?.visible !== false]));
  partDetailMode = true;
  selectedId = id;
  for (const item of components) {
    const itemGroup = geometryById.get(item.id);
    if (itemGroup) itemGroup.visible = item.id === id;
  }
  experience.classList.add('part-detail');
  $('#partPanel').classList.remove('hidden');
  $('#sceneSubtitle').textContent = 'Pinch and move to turn this component · Esc returns to the assembly';
  updateSelection();
  focusModel(1.32, 4.5);
  const viewShift = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(-0.88);
  camera.position.add(viewShift);
  controls.target.add(viewShift);
  controls.update();
  updateStatus('Inspecting component', part.name);
  playActionCue('lock');
  if (soundEnabled && !objectAudio) {
    clearGeneratedSound();
    if (createObjectSound()) syncObjectSound();
  }
}

function closePartView() {
  if (!partDetailMode) return;
  stopPartQuestion();
  partDetailMode = false;
  if (detailVisibility) {
    for (const [id, visible] of detailVisibility) {
      const group = geometryById.get(id);
      if (group) group.visible = visible;
    }
  }
  detailVisibility = null;
  selectedId = 'full-engine';
  experience.classList.remove('part-detail');
  $('#partPanel').classList.add('hidden');
  $('#sceneSubtitle').textContent = importedFile ? 'Pinch to rotate · two hands to move and scale' : 'Pinch to rotate · two hands to move and scale';
  updateSelection();
  focusModel();
  updateStatus(exploded ? 'Assembly exploded' : 'Model ready', 'Full model restored');
}

function selectAt(clientX, clientY, commit = true) {
  const rect = canvas.getBoundingClientRect();
  const cursor = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  const raycaster = new THREE.Raycaster();
  raycaster.params.Points.threshold = Math.max(0.045, camera.position.distanceTo(controls.target) * 0.012);
  raycaster.setFromCamera(cursor, camera);
  if (hologramMix > 0.3) {
    let nearest = Infinity;
    let nearestId = null;
    for (const component of components) {
      const group = geometryById.get(component.id);
      if (!group?.visible || !component.localBounds) continue;
      group.updateWorldMatrix(true, false);
      const worldBounds = component.localBounds.clone().applyMatrix4(group.matrixWorld);
      const point = raycaster.ray.intersectBox(worldBounds, new THREE.Vector3());
      if (!point) continue;
      const distance = point.distanceTo(raycaster.ray.origin);
      if (distance < nearest) { nearest = distance; nearestId = component.id; }
    }
    if (nearestId && commit && selectedId !== nearestId) {
      selectedId = nearestId;
      updateSelection();
    }
    return nearestId;
  }
  const hit = raycaster.intersectObjects([...geometryById.values()], true).find((entry) => {
    let object = entry.object;
    while (object && object !== modelRoot) {
      if (!object.visible) return false;
      object = object.parent;
    }
    return true;
  });
  if (!hit) return null;
  let object = hit.object;
  while (object && !object.userData.componentId) object = object.parent;
  const id = object?.userData.componentId;
  if (!id) return null;
  if (commit && selectedId !== id) {
    selectedId = id;
    updateSelection();
  }
  return id;
}
canvas.addEventListener('pointerdown', (event) => { pointerDown = { x: event.clientX, y: event.clientY }; });
canvas.addEventListener('pointerup', (event) => {
  if (!pointerDown) return;
  if (Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) < 5) {
    const id = selectAt(event.clientX, event.clientY);
    if (id) openPartView(id);
  }
  pointerDown = null;
});

$('#closePartButton').addEventListener('click', closePartView);
$('#backToAssemblyButton').addEventListener('click', closePartView);

function focusModel(fitScale = 1.5, minDistance = 8) {
  const bounds = new THREE.Box3().setFromObject(modelRoot);
  if (bounds.isEmpty()) return;
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const longestSide = Math.max(size.x, size.y, size.z, 0.8);
  const distance = longestSide / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) * fitScale;
  controls.target.copy(center);
  const direction = new THREE.Vector3(5.2, 3.1, 6.2).normalize();
  camera.position.copy(center).addScaledVector(direction, Math.max(minDistance, distance));
  controls.update();
}
function updateStatus(text, footer) {
  $('#statusText').textContent = text;
  if (footer) $('#footerStatus').textContent = footer;
}
function showToast(message, error) {
  const toast = $('#toast');
  $('#toastMessage').textContent = message;
  toast.classList.toggle('error', !!error);
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

const v8GuideSteps = [
  { title: 'Intake', text: 'Air and fuel enter the cylinders as the piston moves down.' },
  { title: 'Compression', text: 'The piston moves up and compresses the mixture before ignition.' },
  { title: 'Power', text: 'Combustion pushes the piston down and turns the crankshaft.' },
  { title: 'Exhaust', text: 'The piston moves up again and pushes exhaust gas out of the cylinder.' },
];

function guideStepsForCurrentModel() {
  if (projectAnalysis) {
    const candidates = (projectAnalysis.components || []).slice(0, 7).map((component) => ({
      title: component.name,
      text: (component.function || component.description || 'Candidate part from reference images.') + ' · ' + (component.provenance || 'inferred') + ' suggestion.',
    }));
    return [{ title: 'Reference summary', text: projectAnalysis.summary }, ...candidates];
  }
  if (projectInfo?.generator === 'local-procedural') return components.map((component) => ({
    title: component.name,
    text: component.description + ' This is a visual approximation generated locally from the prompt.',
  }));
  if (projectInfo?.notes?.trim()) return [{ title: 'Project notes', text: projectInfo.notes }];
  if (importedFile && modelActions.length) return modelActions.map((action) => ({
    title: action.getClip().name || 'Model animation',
    text: 'This animation clip came with the imported GLB. Its movement is shown as authored in the file.',
  }));
  if (importedFile) return [{
    title: 'Model inventory',
    text: components.length + ' named top-level parts were found in this GLB. The file does not include a verified explanation of how they work.',
  }];
  return v8GuideSteps;
}

function updateGuide(index) {
  const steps = guideStepsForCurrentModel();
  if (!steps.length) return;
  guideStep = ((index % steps.length) + steps.length) % steps.length;
  const step = steps[guideStep];
  $('#howStepIndex').textContent = String(guideStep + 1).padStart(2, '0') + ' / ' + String(steps.length).padStart(2, '0');
  $('#howProgressFill').style.width = ((guideStep + 1) / steps.length * 100) + '%';
  $('#howStepTitle').textContent = step.title;
  $('#howStepText').textContent = step.text;
  $('#howNote').textContent = projectAnalysis
    ? 'Gemini reference analysis · candidate functions are suggestions and need review.'
    : projectInfo?.generator === 'local-procedural'
      ? 'Free procedural preview · shapes and functions are illustrative, not verified.'
    : projectInfo?.notes
      ? 'Based on notes you added to this project.'
      : importedFile
        ? 'Imported file metadata · explanations and physical behavior are not verified.'
        : 'Illustrative V8 cycle · timing and firing order are not engine-specific.';
  $('#narrateStepButton span').textContent = window.speechSynthesis?.speaking ? 'Stop voice' : 'Listen';
}

function showHowPanel(force) {
  const open = force == null ? $('#howPanel').classList.contains('hidden') : force;
  if (open && partDetailMode) closePartView();
  $('#howPanel').classList.toggle('hidden', !open);
  guideAuto = !!open && engineMotion && !importedFile && !projectInfo?.generator;
  if (open) updateGuide(guideStep);
  if (!open && window.speechSynthesis) window.speechSynthesis.cancel();
}

function speakGuideStep() {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    showToast('Speech narration is not available in this browser.', true);
    return;
  }
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    $('#narrateStepButton span').textContent = 'Listen';
    return;
  }
  const steps = guideStepsForCurrentModel();
  const step = steps[guideStep];
  if (!step) return;
  const utterance = new SpeechSynthesisUtterance(step.title + '. ' + step.text);
  utterance.rate = 0.95;
  utterance.pitch = 0.92;
  utterance.onend = () => { $('#narrateStepButton span').textContent = 'Listen'; };
  utterance.onerror = () => { $('#narrateStepButton span').textContent = 'Listen'; };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  $('#narrateStepButton span').textContent = 'Stop voice';
}

function syncSoundButton() {
  const button = $('#soundButton');
  button.classList.toggle('active', soundEnabled);
  button.querySelector('span').textContent = soundEnabled ? 'Sound on' : 'Sound';
  button.title = objectAudio
    ? 'Play or mute your sound recording'
    : 'Play or mute an illustrative sound for this object';
}

function soundProfileForObject() {
  const description = [projectInfo?.name, projectInfo?.notes, projectInfo?.category, importedFile?.name, ...components.map((part) => part.name)].filter(Boolean).join(' ').toLowerCase();
  const selectedKey = components.find((part) => part.id === selectedId)?.soundKey;
  const key = selectedKey && selectedKey !== 'ambient' ? selectedKey : projectInfo?.soundKey || selectedKey || inferSoundKey(description);
  if (key === 'heartbeat') return { label: 'heartbeat and breath', frequencies: [34, 48, 67], waveform: 'sine', filter: 180, pulse: 1.15, noise: 260 };
  if (key === 'water') return { label: 'flowing water', frequencies: [55, 110, 165], waveform: 'sine', filter: 360, noise: 620 };
  if (key === 'reactor') return { label: 'plant and turbine hum', frequencies: [49, 98, 196], waveform: 'triangle', filter: 420, pulse: 0.36, noise: 740 };
  if (key === 'engine') return { label: 'motor rumble', frequencies: [46, 92, 138], waveform: 'sawtooth', filter: 240, pulse: 0.7, noise: 340 };
  if (key === 'servo') return { label: 'servo and electronic hum', frequencies: [165, 330, 495], waveform: 'triangle', filter: 720, pulse: 0.48, noise: 980 };
  return { label: 'soft object ambience', frequencies: [58, 116, 174], waveform: 'sine', filter: 320, pulse: 0.42, noise: 480 };
}

function createObjectSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (audioContext || !AudioContextClass) return !!audioContext;
  audioContext = new AudioContextClass();
  const profile = soundProfileForObject();
  soundFrequencies = profile.frequencies;
  engineAudioFilter = audioContext.createBiquadFilter();
  engineAudioFilter.type = 'lowpass';
  engineAudioFilter.frequency.value = profile.filter;
  engineAudioFilter.Q.value = 0.7;
  engineAudioGain = audioContext.createGain();
  engineAudioGain.gain.value = 0;
  engineAudioFilter.connect(engineAudioGain);
  engineAudioGain.connect(audioContext.destination);
  for (const [index, frequency] of profile.frequencies.entries()) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = index === 1 ? 'triangle' : profile.waveform;
    oscillator.frequency.value = frequency;
    gain.gain.value = [0.035, 0.018, 0.009][index];
    oscillator.connect(gain);
    gain.connect(engineAudioFilter);
    oscillator.start();
    engineOscillators.push(oscillator);
  }
  if (profile.noise) {
    const frameCount = audioContext.sampleRate;
    const buffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index++) samples[index] = (Math.random() * 2 - 1) * 0.7;
    const noise = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    filter.type = profile.label === 'flowing water' ? 'lowpass' : 'bandpass';
    filter.frequency.value = profile.noise;
    filter.Q.value = 0.58;
    gain.gain.value = profile.label === 'flowing water' ? 0.09 : 0.024;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(engineAudioGain);
    noise.start();
    engineOscillators.push(noise);
  }
  const pulse = audioContext.createOscillator();
  const pulseDepth = audioContext.createGain();
  pulse.type = 'sine';
  pulse.frequency.value = profile.pulse || 0.42;
  pulseDepth.gain.value = profile.pulse ? 95 : 32;
  pulse.connect(pulseDepth);
  pulseDepth.connect(engineAudioFilter.frequency);
  pulse.start();
  engineOscillators.push(pulse);
  return true;
}

function clearGeneratedSound() {
  if (audioContext) audioContext.close().catch(() => {});
  audioContext = null;
  engineAudioGain = null;
  engineAudioFilter = null;
  engineOscillators = [];
}

function clearObjectAudio() {
  if (objectAudio) objectAudio.pause();
  objectAudio = null;
  if (objectAudioUrl) URL.revokeObjectURL(objectAudioUrl);
  objectAudioUrl = null;
  clearGeneratedSound();
  soundEnabled = false;
  syncObjectSound();
}

function syncObjectSound() {
  if (objectAudio) {
    if (soundEnabled) objectAudio.play().catch(() => {});
    else objectAudio.pause();
  }
  if (audioContext && engineAudioGain) {
    if (audioContext.state === 'suspended' && soundEnabled) audioContext.resume().catch(() => {});
    const target = soundEnabled ? 0.12 : 0;
    engineAudioGain.gain.setTargetAtTime(target, audioContext.currentTime, 0.22);
    const speed = 1 + throttle * 0.78 + (engineMotion ? 0.12 : 0);
    engineOscillators.slice(0, 3).forEach((oscillator, index) => oscillator.frequency.setTargetAtTime(soundFrequencies[index] * speed, audioContext.currentTime, 0.09));
  }
  syncSoundButton();
}

function setModelReady(ready) {
  projectAwaitingModel = !ready;
  experience.classList.toggle('no-model', !ready);
  modelRoot.visible = ready;
  controls.enabled = ready;
  $('#emptyProject').classList.toggle('hidden', ready);
  for (const id of ['gestureButton', 'explodeButton', 'hologramButton', 'motionButton', 'xrayButton', 'soundButton', 'customSoundButton', 'moreControlsButton', 'partsButton', 'pepperGhostButton', 'qualityButton', 'exportGlbButton', 'exportManifestButton', 'exportResearchSheetButton', 'screenshotButton', 'recordClipButton']) $( '#' + id).disabled = !ready;
  $('#explodeButton').disabled = !ready || components.length < 2;
  $('#explodeButton').title = components.length < 2 ? 'Explode is unavailable because this model has one part.' : 'Separate model parts for inspection';
  if (!ready) {
    $('#partCount').textContent = 'NO MODEL';
    $('#sceneStatus').classList.add('is-imported');
    $('#statusText').textContent = 'Waiting for 3D model';
    $('#footerStatus').textContent = 'Add a GLB to enable 3D controls';
  } else updatePartCount();
}

function openProjectDialog() {
  projectAnalysis = null;
  referenceFiles = [];
  generatedReferenceImage = null;
  if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
  referencePreviewUrl = null;
  $('#projectNameInput').value = '';
  $('#projectBriefInput').value = '';
  $('#referenceFilesInput').value = '';
  $('#referenceFileLabel').textContent = 'Upload one, or Gemini will make one when you create.';
  $('#objectImagePreview').removeAttribute('src');
  $('#objectImagePreview').classList.add('hidden');
  $('#removeReferenceImageButton').classList.add('hidden');
  $('#referenceStatus').textContent = 'Nothing is sent until you create the object or generate an image.';
  $('#analysisResult').classList.add('hidden');
  $('#analysisResult').textContent = '';
  renderRecentStudies();
  $('#projectOverlay').classList.remove('hidden');
  $('#projectNameInput').focus();
}

function readRecentStudies() {
  try {
    const records = JSON.parse(localStorage.getItem('voir-recent-studies') || '[]');
    return Array.isArray(records) ? records.filter((record) => record?.result?.components?.length) : [];
  } catch (error) { return []; }
}

function rememberRecentStudy(record) {
  const records = readRecentStudies().filter((item) => item.name !== record.name);
  records.unshift({ ...record, savedAt: new Date().toISOString() });
  try { localStorage.setItem('voir-recent-studies', JSON.stringify(records.slice(0, 5))); } catch (error) { /* local persistence is optional */ }
  renderRecentStudies();
}

function renderRecentStudies() {
  const wrapper = $('#recentObjects');
  const list = $('#recentObjectList');
  if (!wrapper || !list) return;
  const records = readRecentStudies();
  list.replaceChildren();
  wrapper.classList.toggle('hidden', !records.length);
  for (const record of records) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = record.name;
    button.title = 'Reopen this saved research study without another Gemini request';
    button.addEventListener('click', () => {
      buildGeminiStudy(record.result, record.name, record.description || '', null);
      showToast('Saved study reopened locally');
    });
    list.append(button);
  }
}

function closeProjectDialog() {
  $('#projectOverlay').classList.add('hidden');
}

function renderAnalysis(result) {
  const box = $('#analysisResult');
  box.replaceChildren();
  const heading = document.createElement('strong');
  heading.textContent = result.subject + ' · ' + (result.category || 'OBJECT');
  const summary = document.createElement('div');
  summary.textContent = result.summary;
  box.append(heading, summary);
  if (result.components?.length) {
    const list = document.createElement('ul');
    for (const item of result.components.slice(0, 12)) {
      const row = document.createElement('li');
      row.textContent = item.name + ' · ' + (item.provenance || 'inferred') + ' · ' + Math.round((item.confidence || 0) * 100) + '%';
      list.append(row);
    }
    box.append(list);
  }
  if (result.sources?.length) {
    const sourceLabel = document.createElement('strong');
    sourceLabel.textContent = 'Sources';
    const sourceList = document.createElement('ul');
    for (const source of result.sources.slice(0, 6)) {
      const sourceUrl = safeSourceUrl(source.url);
      if (!sourceUrl) continue;
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = source.title;
      row.append(link);
      sourceList.append(row);
    }
    box.append(sourceLabel, sourceList);
  }
  box.classList.remove('hidden');
}

function returnToDemo() {
  projectInfo = null;
  projectAnalysis = null;
  if (importedFile) {
    $('#emptyProjectText').textContent = 'This model is ready to explore.';
  }
  setModelReady(true);
  buildV8();
  $('#sceneTitle').innerHTML = 'V8 <span>ENGINE</span>';
  $('#sceneType').textContent = '3D MODEL';
  $('#sceneSubtitle').textContent = 'Pinch to rotate · two hands to move and scale';
  setMotion(false);
  focusModel();
  updateStatus('Model ready', 'Demo model restored');
}

function updateExplosion(delta) {
  const target = exploded ? 1 : 0;
  explosionAmount += (target - explosionAmount) * Math.min(1, delta * 4.8);
  if (Math.abs(target - explosionAmount) < 0.0008) explosionAmount = target;
  for (const item of components) {
    const group = geometryById.get(item.id);
    if (!group || !item.home) continue;
    group.position.copy(item.home).addScaledVector(item.explode, explosionAmount);
  }
}
function setExploded(next) {
  if (projectAwaitingModel) return;
  if (next === exploded) return;
  if (next && components.length < 2) {
    showToast('Explode needs at least two model parts.', true);
    return;
  }
  exploded = next;
  $('#explodeButton').classList.toggle('active', exploded);
  $('#explodeButton span').textContent = exploded ? 'Assemble' : 'Explode';
  updateStatus(exploded ? 'Assembly exploded' : 'Model ready', exploded ? 'Parts separated for inspection' : 'Ready to explore');
  playActionCue(exploded ? 'open' : 'lock');
}

function componentTriangles(group) {
  group.updateWorldMatrix(true, true);
  const toGroup = group.matrixWorld.clone().invert();
  const triangles = [];
  let totalArea = 0;
  group.traverse((object) => {
    if (!object.isMesh || !object.geometry?.attributes?.position || object.userData.isHologramPoint || object.userData.isHologramShell) return;
    object.updateWorldMatrix(true, false);
    const transform = toGroup.clone().multiply(object.matrixWorld);
    const geometry = object.geometry;
    const position = geometry.attributes.position;
    const index = geometry.index;
    const count = index ? index.count : position.count;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const edgeA = new THREE.Vector3();
    const edgeB = new THREE.Vector3();
    for (let offset = 0; offset + 2 < count; offset += 3) {
      const ia = index ? index.getX(offset) : offset;
      const ib = index ? index.getX(offset + 1) : offset + 1;
      const ic = index ? index.getX(offset + 2) : offset + 2;
      a.fromBufferAttribute(position, ia).applyMatrix4(transform);
      b.fromBufferAttribute(position, ib).applyMatrix4(transform);
      c.fromBufferAttribute(position, ic).applyMatrix4(transform);
      const area = edgeA.subVectors(b, a).cross(edgeB.subVectors(c, a)).length() * 0.5;
      if (area < 0.0000001) continue;
      totalArea += area;
      triangles.push({ a: a.clone(), b: b.clone(), c: c.clone(), area, cumulative: totalArea });
    }
  });
  return { triangles, totalArea };
}

function createHologramPoints(group, component, count, seedOffset) {
  const { triangles, totalArea } = componentTriangles(group);
  if (!triangles.length || !totalArea || !count) return 0;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let seed = (seedOffset + 1) * 2654435761 >>> 0;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let point = 0; point < count; point++) {
    const target = random() * totalArea;
    let low = 0;
    let high = triangles.length - 1;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (triangles[middle].cumulative < target) low = middle + 1;
      else high = middle;
    }
    const triangle = triangles[low];
    const root = Math.sqrt(random());
    const second = random();
    const wa = 1 - root;
    const wb = root * (1 - second);
    const wc = root * second;
    const offset = point * 3;
    positions[offset] = triangle.a.x * wa + triangle.b.x * wb + triangle.c.x * wc;
    positions[offset + 1] = triangle.a.y * wa + triangle.b.y * wb + triangle.c.y * wc;
    positions[offset + 2] = triangle.a.z * wa + triangle.b.z * wb + triangle.c.z * wc;
    const glint = 0.62 + random() * 0.38;
    colors[offset] = 0.045 * glint;
    colors[offset + 1] = 0.34 * glint;
    colors[offset + 2] = 0.34 * glint;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.PointsMaterial({
    size: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const points = new THREE.Points(geometry, material);
  points.name = component.name + ' hologram';
  points.userData.componentId = component.id;
  points.userData.isHologramPoint = true;
  points.renderOrder = 3;
  group.add(points);
  component.hologramPoints = points;
  return count;
}

function buildHologramShells() {
  const vertexShader = `
    varying vec3 vNormalView;
    varying vec3 vViewPosition;
    varying vec3 vLocalPosition;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vNormalView = normalize(normalMatrix * normal);
      vViewPosition = -mvPosition.xyz;
      vLocalPosition = position;
      gl_Position = projectionMatrix * mvPosition;
    }
  `;
  const fragmentShader = `
    uniform float uTime;
    uniform float uOpacity;
    varying vec3 vNormalView;
    varying vec3 vViewPosition;
    varying vec3 vLocalPosition;
    void main() {
      float facing = max(dot(normalize(vNormalView), normalize(vViewPosition)), 0.0);
      float fresnel = pow(1.0 - facing, 2.1);
      float scan = 0.82 + 0.18 * sin(vLocalPosition.y * 86.0 - uTime * 2.8);
      float alpha = smoothstep(0.07, 0.92, fresnel) * scan * uOpacity;
      vec3 color = vec3(0.28, 0.94, 1.0) * (0.72 + fresnel * 0.75);
      gl_FragColor = vec4(color, alpha);
    }
  `;
  for (const component of components) {
    const group = geometryById.get(component.id);
    if (!group) continue;
    group.traverse((object) => {
      if (!object.isMesh || object.userData.isHologramShell || object.userData.isHologramPoint) return;
      const shell = new THREE.Mesh(object.geometry, new THREE.ShaderMaterial({
        uniforms: { uTime: { value: engineTime }, uOpacity: { value: 0 } },
        vertexShader, fragmentShader, transparent: true, blending: THREE.AdditiveBlending,
        side: THREE.BackSide, depthWrite: false, toneMapped: false,
      }));
      shell.name = object.name + ' hologram rim';
      shell.userData.isHologramShell = true;
      shell.userData.componentId = component.id;
      shell.scale.setScalar(1.018);
      shell.renderOrder = 4;
      object.add(shell);
    });
  }
}

function buildHologram() {
  if (hologramReady) return;
  const distributable = components.map((component) => {
    const group = geometryById.get(component.id);
    return { component, group, ...componentTriangles(group) };
  }).filter((item) => item.group && item.totalArea > 0);
  const totalArea = distributable.reduce((sum, item) => sum + item.totalArea, 0);
  if (!distributable.length || totalArea <= 0) throw new Error('This model has no triangle surfaces to turn into a hologram.');
  const totalPoints = renderQuality === 'high' ? 300_000 : 90_000;
  let used = 0;
  for (let index = 0; index < distributable.length; index++) {
    const item = distributable[index];
    item.component.localBounds = new THREE.Box3().setFromObject(item.group).applyMatrix4(item.group.matrixWorld.clone().invert());
    const count = index === distributable.length - 1
      ? totalPoints - used
      : Math.floor(totalPoints * item.totalArea / totalArea);
    used += createHologramPoints(item.group, item.component, count, index);
  }
  buildHologramShells();
  hologramReady = true;
  $('#hologramButton').classList.add('active');
  $('#hologramButton span').textContent = 'Solid view';
  showToast(`Hologram ready · ${Math.round(totalPoints / 1000)}k points`);
}

function updateModelVisuals(delta) {
  const target = hologramEnabled ? 1 : 0;
  hologramMix += (target - hologramMix) * Math.min(1, delta * 2.8);
  if (Math.abs(target - hologramMix) < 0.002) hologramMix = target;
  for (const component of components) {
    const group = geometryById.get(component.id);
    if (!group) continue;
    group.traverse((object) => {
      if (object.isPoints && object.userData.isHologramPoint) {
        object.visible = hologramMix > 0.001;
        object.material.opacity = hologramMix * (0.55 + Math.sin(engineTime * 1.3) * 0.035);
        return;
      }
      if (object.userData.isHologramShell) {
        object.visible = hologramMix > 0.001;
        object.material.uniforms.uTime.value = engineTime;
        object.material.uniforms.uOpacity.value = hologramMix * 0.94;
        return;
      }
      if (!object.isMesh || object.userData.isHologramPoint) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        if (!material) continue;
        if (!materialDefaults.has(material)) {
          materialDefaults.set(material, { opacity: material.opacity == null ? 1 : material.opacity, transparent: !!material.transparent, depthWrite: material.depthWrite !== false });
        }
        const base = materialDefaults.get(material);
        const faded = hologramMix > 0.001;
        const transparent = base.transparent || faded || xrayEnabled;
        if (material.transparent !== transparent) material.needsUpdate = true;
        material.transparent = transparent;
        material.opacity = base.opacity * (1 - hologramMix) * (xrayEnabled ? 0.22 : 1);
        material.depthWrite = base.depthWrite && !xrayEnabled && hologramMix < 0.001;
      }
      object.visible = hologramMix < 0.985;
    });
  }
}

function setHologram(value) {
  if (projectAwaitingModel) return;
  const next = value == null ? !hologramEnabled : value;
  if (next) {
    try { buildHologram(); }
    catch (error) { showToast(error.message || 'Hologram generation failed.', true); return; }
  }
  hologramEnabled = next;
  experience.classList.toggle('hologram-view', next);
  if (!next) togglePepperGhost(false);
  $('#hologramButton').classList.toggle('active', next);
  $('#hologramButton span').textContent = next ? 'Solid view' : 'Hologram';
  updateStatus(next ? 'Hologram view' : 'Model ready', next ? 'Black field · scanlines · fresnel edge glow' : 'Ready to explore');
  playActionCue(next ? 'power' : 'lock');
}

function clearHologramPoints() {
  for (const component of components) {
    const group = geometryById.get(component.id);
    if (!group) continue;
    const hologramObjects = [];
    group.traverse((object) => {
      if (object.userData.isHologramPoint || object.userData.isHologramShell) hologramObjects.push(object);
    });
    for (const object of hologramObjects) {
      if (object.userData.isHologramPoint) object.geometry.dispose();
      object.material?.dispose?.();
      object.parent?.remove(object);
    }
    component.hologramPoints = null;
  }
  hologramReady = false;
}

function setQuality() {
  renderQuality = renderQuality === 'high' ? 'fast' : 'high';
  const ratio = Math.min(window.devicePixelRatio || 1, renderQuality === 'high' ? 1.7 : 1.05);
  renderer.setPixelRatio(ratio);
  fitRenderer();
  $('#qualityButton span').textContent = `Quality: ${renderQuality}`;
  $('#qualityButton').title = renderQuality === 'high' ? 'High quality · richer hologram and sharper edges' : 'Fast quality · lighter rendering for slower devices';
  if (hologramReady) {
    clearHologramPoints();
    try { buildHologram(); }
    catch (error) { showToast(error.message || 'Could not rebuild hologram.', true); }
  } else showToast(renderQuality === 'high' ? 'High render quality' : 'Fast render quality');
}

function togglePepperGhost(value) {
  const next = value == null ? !pepperGhostEnabled : value;
  if (next && !hologramEnabled) setHologram(true);
  if (next && !hologramEnabled) return;
  pepperGhostEnabled = next;
  experience.classList.toggle('pepper-ghost', next);
  pepperCanvas.classList.toggle('hidden', !next);
  $('#pepperGhostButton').classList.toggle('active', next);
  if (!next) pepperContext.clearRect(0, 0, pepperCanvas.width, pepperCanvas.height);
  showToast(next ? 'Pepper’s Ghost layout · use a four-way mirror' : 'Single display restored');
}

function renderPepperGhost() {
  if (!pepperGhostEnabled || pepperCanvas.classList.contains('hidden')) return;
  const width = canvas.width;
  const height = canvas.height;
  if (pepperCanvas.width !== width || pepperCanvas.height !== height) {
    pepperCanvas.width = width;
    pepperCanvas.height = height;
  }
  pepperContext.clearRect(0, 0, width, height);
  const side = Math.min(width, height) * 0.5;
  const centerX = width * 0.5;
  const centerY = height * 0.5;
  for (let index = 0; index < 4; index++) {
    const angle = index * Math.PI * 0.5;
    pepperContext.save();
    pepperContext.translate(centerX, centerY);
    pepperContext.rotate(angle);
    pepperContext.globalAlpha = 0.9;
    pepperContext.drawImage(canvas, -side * 0.5, -side * 0.5, side, side);
    pepperContext.restore();
  }
}

function setXray(value) {
  if (projectAwaitingModel) return;
  xrayEnabled = value == null ? !xrayEnabled : value;
  $('#xrayButton').classList.toggle('active', xrayEnabled);
  updateStatus(xrayEnabled ? 'X-ray view' : (exploded ? 'Assembly exploded' : 'Model ready'), xrayEnabled ? 'M · see through the full model' : 'Solid materials restored');
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const delta = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  controls.update();
  if (engineMotion) {
    engineTime += delta * (2.8 + throttle * 5.2);
    if (modelMixer) modelMixer.update(delta * (1 + throttle * 1.85));
    if (!importedFile && !projectInfo?.generator) {
      const crank = geometryById.get('crank');
      if (crank) crank.rotation.x += delta * (1.2 + throttle * 2.2);
      for (const item of pistonSliders) item.slider.position.y = item.homeY + Math.sin(engineTime + item.phase) * (0.105 + throttle * 0.035);
    } else if (projectInfo?.generator) {
      modelRoot.rotation.y += delta * (0.16 + throttle * 0.3);
    } else if (!modelActions.length) {
      modelRoot.rotation.y += delta * (0.22 + throttle * 0.48);
    }
    warm.intensity = 18 + (Math.sin(engineTime * 3) + 1) * 4;
    if (guideAuto && !$('#howPanel').classList.contains('hidden')) {
      const nextGuideStep = Math.floor(engineTime / 5) % v8GuideSteps.length;
      if (nextGuideStep !== guideStep) updateGuide(nextGuideStep);
    }
  } else {
    if (throttle && !soundEnabled) throttle = 0;
    warm.intensity += (22 - warm.intensity) * delta * 0.8;
  }
  if (audioContext && engineAudioGain && soundEnabled && now - lastAudioUpdate > 90) {
    lastAudioUpdate = now;
    const speed = 1 + throttle * 0.78 + (engineMotion ? 0.12 : 0);
    engineOscillators.slice(0, 3).forEach((oscillator, index) => oscillator.frequency.setTargetAtTime(soundFrequencies[index] * speed, audioContext.currentTime, 0.09));
  }
  halo.rotation.z += delta * 0.055;
  haloTwo.rotation.y -= delta * 0.035;
  updateExplosion(delta);
  updateModelVisuals(delta);
  renderer.render(scene, camera);
  renderPepperGhost();
  renderClipFrame(now);
}
requestAnimationFrame(animate);

function fitRenderer() {
  const bounds = experience.getBoundingClientRect();
  renderer.setSize(Math.max(1, bounds.width), Math.max(1, bounds.height), false);
  camera.aspect = bounds.width / bounds.height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(fitRenderer).observe(experience);
fitRenderer();

function setMotion(value) {
  if (projectAwaitingModel || !components.length) return;
  engineMotion = value;
  throttle = 0;
  for (const action of modelActions) {
    action.enabled = true;
    action.paused = !value;
    if (value) action.play();
  }
  $('#motionButton').classList.toggle('active', value);
  $('#motionButton span').textContent = value ? 'Pause' : 'Run model';
  const runningDetail = modelActions.length ? 'Playing animation from the GLB' : projectInfo?.generator ? 'Local preview turntable · visual motion only' : importedFile ? 'Showcase turntable · visual motion only' : 'Mechanism animation · not a physics simulation';
  updateStatus(value ? 'Motion playing' : (exploded ? 'Assembly exploded' : 'Model ready'), value ? runningDetail : 'Ready to explore');
  syncObjectSound();
  if (value && !importedFile && !projectInfo?.generator && $('#howPanel').classList.contains('hidden') === false) guideAuto = true;
  else if (!value) guideAuto = false;
}

function addImportedPart(node, index, root, normalizationScale, center) {
  const before = new THREE.Box3().setFromObject(node);
  if (before.isEmpty()) return;
  const worldCenter = before.getCenter(new THREE.Vector3());
  const localCenter = root.worldToLocal(worldCenter.clone());
  const offset = worldCenter.sub(center);
  if (offset.lengthSq() < 0.001) offset.set(index % 2 ? 1 : -1, 0.5 + index * 0.1, index % 3 ? 0.6 : -0.6);
  offset.normalize().multiplyScalar(0.64 / normalizationScale);
  const raw = node.name && node.name.trim() ? node.name.trim() : 'Part ' + (index + 1);
  const id = 'imported-' + index + '-' + raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
  const group = new THREE.Group();
  group.name = raw;
  group.userData.componentId = id;
  group.position.copy(localCenter);
  root.add(group);
  group.attach(node);
  const materialNames = new Set();
  group.traverse((object) => { if (object.isMesh) { object.userData.componentId = id; object.castShadow = true; object.receiveShadow = true; } });
  group.traverse((object) => {
    if (!object.isMesh) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) if (material?.name) materialNames.add(material.name);
  });
  geometryById.set(id, group);
  const component = {
    id, name: raw, home: group.position.clone(), explode: offset,
    description: 'Imported from your 3D model. The source file does not provide a verified explanation for this part.',
    source: 'Imported GLB', dimensions: 'Scale units unknown',
    materials: materialNames.size ? [...materialNames].slice(0, 3).join(', ') : 'Not named in source file',
    accuracy: 'Imported as supplied',
    soundKey: inferSoundKey(raw + ' ' + projectInfo?.name),
  };
  group.userData.voirManifest = { id, name: raw, role: component.description, sound_key: component.soundKey };
  components.push(component);
}

async function importModel(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.glb')) return showToast('Choose a .glb model file.', true);
  if (file.size > 150 * 1024 * 1024) return showToast('Choose a GLB smaller than 150 MB.', true);
  showToast('Opening ' + file.name + '…');
  try {
    const loader = new GLTFLoader();
    const buffer = await file.arrayBuffer();
    const gltf = await new Promise((resolve, reject) => loader.parse(buffer, '', resolve, reject));
    if (!gltf.scene) throw new Error('No scene was found in this GLB.');
    clearObjectAudio();
    projectInfo = null;
    projectAnalysis = null;
    clearModelRoot();
    geometryById.clear();
    components.length = 0;
    pistonSliders.length = 0;
    partDetailMode = false;
    detailVisibility = null;
    $('#partPanel').classList.add('hidden');
    hologramEnabled = false;
    hologramMix = 0;
    hologramReady = false;
    experience.classList.remove('hologram-view', 'pepper-ghost');
    pepperGhostEnabled = false;
    pepperCanvas.classList.add('hidden');
    $('#hologramButton').classList.remove('active');
    $('#hologramButton span').textContent = 'Hologram';
    xrayEnabled = false;
    $('#xrayButton').classList.remove('active');
    modelMixer = null;
    modelActions = [];
    const root = new THREE.Group();
    root.name = 'Imported model';
    root.add(gltf.scene);
    const bounds = new THREE.Box3().setFromObject(root);
    if (bounds.isEmpty()) throw new Error('No visible geometry was found in this GLB.');
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z);
    const normalizationScale = max > 0 ? 3.4 / max : 1;
    root.scale.setScalar(normalizationScale);
    root.position.copy(center).multiplyScalar(-normalizationScale);
    modelRoot.add(root);
    const normalizedCenter = new THREE.Vector3();
    new THREE.Box3().setFromObject(root).getCenter(normalizedCenter);
    let nodes = [...gltf.scene.children];
    if (nodes.length === 1 && nodes[0].children.length > 1 && !nodes[0].isMesh) nodes = [...nodes[0].children];
    if (!nodes.length) nodes = [gltf.scene];
    nodes.forEach((node, index) => addImportedPart(node, index, root, normalizationScale, normalizedCenter));
    if (!components.length) throw new Error('No model parts could be read.');
    importedFile = file;
    if (gltf.animations?.length) {
      modelMixer = new THREE.AnimationMixer(gltf.scene);
      modelActions = gltf.animations.map((clip) => {
        const action = modelMixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.paused = true;
        return action;
      });
    }
    selectedId = components[0].id;
    exploded = false;
    explosionAmount = 0;
    setModelReady(true);
    $('#emptyProject').classList.add('hidden');
    $('#sceneTitle').textContent = (projectInfo?.name || file.name.replace(/.glb$/i, '').replace(/[_-]+/g, ' ')).toUpperCase();
    $('#sceneTitle').dataset.imported = 'true';
    $('#sceneType').textContent = projectInfo ? 'PROJECT MODEL' : 'IMPORTED GLB';
    $('#sceneSubtitle').textContent = projectInfo?.notes || 'Pinch to rotate · two hands to move and scale';
    updatePartCount();
    updateSelection();
    focusModel();
    syncSoundButton();
    showToast(file.name + ' ready for gesture control');
  } catch (error) {
    showToast(error.message || 'This GLB could not be opened.', true);
  }
}

function setGestureMode(active, message) {
  if (active && projectAwaitingModel) return;
  experience.classList.toggle('gesture-active', active);
  cameraBackdrop.classList.toggle('hidden', !active);
  gestureHud.classList.toggle('hidden', !active);
  $('#gestureButton').classList.toggle('active', active);
  $('#gestureButton span:nth-child(2)').textContent = active ? 'Gesture active' : 'Gesture mode';
  if (!active) setGestureCue('', '');
  if (message) $('#gestureText').textContent = message;
  if (active) updateStatus('Waiting for hands', 'Show one or both hands');
  else if (!exploded) updateStatus('Model ready', 'Ready to explore');
}
function setGestureCue(action, message) {
  if (highlightedGesture !== action) {
    document.querySelectorAll('.gesture-tile.is-active').forEach((tile) => tile.classList.remove('is-active'));
    const tile = action ? document.querySelector(`.gesture-tile[data-gesture="${action}"]`) : null;
    if (tile) tile.classList.add('is-active');
    highlightedGesture = action || '';
  }
  if (message && $('#gestureText').textContent !== message) $('#gestureText').textContent = message;
}
async function startHandTracking() {
  const button = $('#gestureButton');
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is not available in this browser.');
  button.disabled = true;
  setGestureMode(true, 'Starting hand tracking…');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } });
  video.srcObject = stream;
  try {
    await video.play();
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/+esm');
    const fileset = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm');
    const recognizerOptions = {
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', delegate: 'GPU' },
      runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.57, minHandPresenceConfidence: 0.54, minTrackingConfidence: 0.52,
    };
    let recognizer;
    try { recognizer = await vision.GestureRecognizer.createFromOptions(fileset, recognizerOptions); }
    catch (gpuError) {
      recognizerOptions.baseOptions.delegate = 'CPU';
      recognizer = await vision.GestureRecognizer.createFromOptions(fileset, recognizerOptions);
    }
    handTracking = {
      stream, recognizer, running: true, previousSpan: null, previousMidpoint: null,
      lastPinch: false, rotatePoint: null, hoveredId: null,
      hoverCandidate: null, hoverCandidateSince: 0, filteredHands: new Map(), pinchStates: new Map(),
      lastVideoTime: -1, lightCanvas: document.createElement('canvas'), lastLightCheck: 0, lowLight: false,
    };
    cameraLoading.classList.add('ready');
    button.disabled = false;
    setGestureCue('', 'Tracking ready · move your hands into view');
    updateStatus('Hand tracking live', 'Local camera tracking active');
    trackHands(handTracking);
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    handTracking = null;
    setGestureMode(false);
    button.disabled = false;
    throw new Error('Hand tracking could not start. ' + (error.message || 'Check camera permission and connection.'));
  }
}
function trackHands(state) {
  if (!state.running || handTracking !== state) return;
  const processFrame = (time) => {
    if (!state.running || handTracking !== state) return;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== state.lastVideoTime) {
      state.lastVideoTime = video.currentTime;
      if (time - state.lastLightCheck > 1600) {
        state.lastLightCheck = time;
        try {
          state.lightCanvas.width = 16;
          state.lightCanvas.height = 12;
          const lightContext = state.lightCanvas.getContext('2d', { willReadFrequently: true });
          lightContext.drawImage(video, 0, 0, 16, 12);
          const pixels = lightContext.getImageData(0, 0, 16, 12).data;
          let brightness = 0;
          for (let offset = 0; offset < pixels.length; offset += 4) brightness += pixels[offset] * 0.2126 + pixels[offset + 1] * 0.7152 + pixels[offset + 2] * 0.0722;
          state.lowLight = brightness / (pixels.length / 4) < 38;
        } catch (error) { state.lowLight = false; }
      }
      try { processGestures(state.recognizer.recognizeForVideo(video, time), state); }
      catch (error) { $('#gestureText').textContent = 'Tracking paused · show your hands clearly'; }
    }
    trackHands(state);
  };
  if (typeof video.requestVideoFrameCallback === 'function') video.requestVideoFrameCallback((time) => processFrame(time));
  else requestAnimationFrame((time) => processFrame(time));
}

const handConnections = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];
function drawHands(hands) {
  const bounds = handCanvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = Math.max(1, Math.round(bounds.width * ratio));
  const height = Math.max(1, Math.round(bounds.height * ratio));
  if (handCanvas.width !== width || handCanvas.height !== height) { handCanvas.width = width; handCanvas.height = height; }
  const ctx = handCanvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  for (const landmarks of hands) {
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(112,255,222,.94)';
    ctx.lineWidth = Math.max(1.8 * ratio, Math.min(3.4 * ratio, width * 0.0022));
    ctx.shadowColor = '#45efda';
    ctx.shadowBlur = 8 * ratio;
    for (const pair of handConnections) {
      const a = landmarks[pair[0]];
      const b = landmarks[pair[1]];
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    landmarks.forEach((point, index) => {
      ctx.beginPath();
      ctx.fillStyle = [4,8,12,16,20].includes(index) ? '#f5fff5' : '#7cf5d9';
      ctx.arc(point.x * width, point.y * height, Math.max(2 * ratio, Math.min(4.5 * ratio, width * 0.0025)), 0, Math.PI * 2);
      ctx.fill();
    });
  }
}
function handleDiscreteGesture(state, label, isPinching) {
  const commands = {
    Thumb_Up: { action: 'sound', message: 'Thumbs up · object sound on', run: () => setSoundEnabled(true, 'Object sound on') },
    Thumb_Down: { action: 'sound', message: 'Thumbs down · object sound off', run: () => setSoundEnabled(false, 'Object sound off') },
    Victory: { action: 'hologram', message: 'Peace sign · hologram view', run: () => setHologram() },
  };
  const command = !isPinching ? commands[label] : null;
  if (!command) {
    state.commandCandidate = null;
    state.commandFired = false;
    return false;
  }
  const now = performance.now();
  if (state.commandCandidate !== label) {
    state.commandCandidate = label;
    state.commandCandidateSince = now;
    state.commandFired = false;
  }
  if (!state.commandFired && now - state.commandCandidateSince > 240 && now >= (state.commandCooldownUntil || 0)) {
    command.run();
    state.commandFired = true;
    state.commandCooldownUntil = now + 700;
  }
  setGestureCue(command.action, state.commandFired ? command.message : `Hold ${label === 'Victory' ? 'a peace sign' : label === 'Thumb_Up' ? 'thumbs up' : 'thumbs down'} briefly`);
  return true;
}

function processGestures(result, state) {
  const rawHands = result.landmarks || [];
  if (!rawHands.length) {
    state.filteredHands?.clear();
    state.pinchStates?.clear();
    state.previousSpan = null;
    state.previousMidpoint = null;
    state.lastPinch = false;
    state.rotatePoint = null;
    state.hoveredId = null;
    state.hoverCandidate = null;
    state.hoverCandidateSince = 0;
    state.openPalmsSince = 0;
    state.frameGestureTriggered = false;
    state.fistSpanStart = null;
    state.pinchStartTime = 0;
    state.pinchStartPoint = null;
    state.pinchMoved = false;
    state.snapDisabled = false;
    throttle = 0;
    handCursor.classList.remove('visible', 'pinch');
    state.commandCandidate = null;
    state.commandFired = false;
    state.noHandsSince ||= performance.now();
    const missingLongEnough = performance.now() - state.noHandsSince > 2600;
    setGestureCue('', missingLongEnough && state.lowLight ? 'Low light · face a light and keep hands visible' : missingLongEnough ? 'Hands not found · move closer or add light' : 'Show your hands to begin');
    return;
  }
  state.noHandsSince = 0;
  state.filteredHands ||= new Map();
  state.pinchStates ||= new Map();
  const handedness = (index) => result.handednesses?.[index]?.[0]?.categoryName || 'hand-' + index;
  const hands = rawHands.map((points, index) => {
    const key = handedness(index);
    const previous = state.filteredHands.get(key);
    const filtered = !previous || previous.length !== points.length
      ? points.map((point) => ({ x: point.x, y: point.y, z: point.z || 0 }))
      : points.map((point, pointIndex) => {
        const prior = previous[pointIndex];
        const dx = point.x - prior.x;
        const dy = point.y - prior.y;
        const distance = Math.hypot(dx, dy);
        const alpha = THREE.MathUtils.clamp(0.68 + distance * 4.0, 0.68, 0.94);
        return {
          x: prior.x + dx * alpha,
          y: prior.y + dy * alpha,
          z: prior.z + ((point.z || 0) - prior.z) * alpha,
        };
      });
    state.filteredHands.set(key, filtered);
    return filtered;
  });
  drawHands(hands);
  const palm = (points) => ({ x: 1 - points[9].x, y: points[9].y });
  const category = (index) => {
    const output = result.gestures?.[index]?.[0];
    return output && output.score >= 0.56 ? output.categoryName : 'None';
  };
  const isPinch = (points, index) => {
    const thumb = points[4];
    const finger = points[8];
    const palmWidth = Math.max(0.035, Math.hypot(points[5].x - points[17].x, points[5].y - points[17].y));
    const ratio = Math.hypot(thumb.x - finger.x, thumb.y - finger.y) / palmWidth;
    const key = handedness(index);
    const wasPinched = state.pinchStates.get(key) || false;
    const nowPinched = wasPinched ? ratio < 0.49 : ratio < 0.34;
    state.pinchStates.set(key, nowPinched);
    return nowPinched;
  };
  const pinches = hands.map((points, index) => isPinch(points, index));
  const labels = hands.map((_, index) => category(index));

  if (hands.length === 1 && handleDiscreteGesture(state, labels[0], pinches[0])) return;
  if (hands.length > 1) {
    state.commandCandidate = null;
    state.commandFired = false;
  }

  if (hands.length > 1 && labels.slice(0, 2).every((label) => label === 'Open_Palm')) {
    state.fistSpanStart = null;
    if (!state.openPalmsSince) state.openPalmsSince = performance.now();
    if (performance.now() - state.openPalmsSince > 550 && !state.frameGestureTriggered) {
      recenterView();
      state.frameGestureTriggered = true;
    }
    state.previousSpan = null;
    state.previousMidpoint = null;
    state.lastPinch = false;
    state.rotatePoint = null;
    handCursor.classList.remove('visible', 'pinch');
    setGestureCue('frame', state.frameGestureTriggered ? 'Model framed · lower your hands to finish' : 'Hold both open hands to frame the model');
    return;
  }
  state.openPalmsSince = 0;
  state.frameGestureTriggered = false;

  if (hands.length > 1 && labels.slice(0, 2).every((label) => label === 'Closed_Fist')) {
    if (components.length < 2) {
      setGestureCue('explode', 'This model has one part · explode is unavailable');
      return;
    }
    const first = palm(hands[0]);
    const second = palm(hands[1]);
    const span = Math.hypot(first.x - second.x, first.y - second.y);
    if (state.fistSpanStart == null) state.fistSpanStart = span;
    const spread = span - state.fistSpanStart;
    if (spread > 0.15 && !exploded) setExploded(true);
    if (spread < 0.045 && exploded) setExploded(false);
    state.previousSpan = null;
    state.previousMidpoint = null;
    state.lastPinch = false;
    state.rotatePoint = null;
    handCursor.classList.remove('visible', 'pinch');
    setGestureCue('explode', exploded ? 'Bring both fists together to assemble' : 'Pull both fists apart to explode');
    return;
  }
  state.fistSpanStart = null;

  if (hands.length > 1 && pinches.slice(0, 2).every(Boolean)) {
    throttle = 0;
    const first = palm(hands[0]);
    const second = palm(hands[1]);
    const span = Math.hypot(first.x - second.x, first.y - second.y);
    const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    if (state.previousSpan != null && state.previousMidpoint) {
      const delta = span - state.previousSpan;
      const vector = camera.position.clone().sub(controls.target);
      vector.multiplyScalar(THREE.MathUtils.clamp(1 - delta * 2.1, 0.88, 1.12));
      const worldScale = camera.position.distanceTo(controls.target) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const move = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(-(midpoint.x - state.previousMidpoint.x) * worldScale * camera.aspect);
      move.add(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar((midpoint.y - state.previousMidpoint.y) * worldScale));
      controls.target.add(move);
      camera.position.copy(controls.target).add(vector);
      controls.update();
    }
    state.previousSpan = span;
    state.previousMidpoint = midpoint;
    state.lastPinch = false;
    state.rotatePoint = null;
    handCursor.classList.remove('visible', 'pinch');
    setGestureCue('move', 'Two pinches · move the model or spread to scale');
    return;
  }
  state.previousSpan = null;
  state.previousMidpoint = null;

  const pinchingIndex = hands.findIndex((_, index) => pinches[index]);
  const indicatingIndex = hands.findIndex((_, index) => labels[index] === 'Open_Palm' || labels[index] === 'Pointing_Up');
  const primaryIndex = hands.length === 1 ? 0 : (pinchingIndex >= 0 ? pinchingIndex : indicatingIndex >= 0 ? indicatingIndex : 0);
  const points = hands[primaryIndex >= 0 ? primaryIndex : 0];
  const label = labels[primaryIndex >= 0 ? primaryIndex : 0];
  if (hands.length === 1 && label === 'Closed_Fist') {
    state.clutchSince ||= performance.now();
    state.clutchActive = performance.now() - state.clutchSince > 280;
    state.rotatePoint = null;
    state.lastPinch = false;
    throttle = 0;
    setGestureCue('clutch', state.clutchActive ? 'Clutch held · movement paused' : 'Close your fist briefly to clutch');
    return;
  }
  if (state.clutchActive) {
    state.clutchActive = false;
    state.clutchSince = 0;
    setGestureCue('', 'Clutch released · controls live');
    return;
  }
  state.clutchSince = 0;
  const indexTip = points[8];
  const pinch = pinches[primaryIndex >= 0 ? primaryIndex : 0];
  const openPalm = label === 'Open_Palm';
  const point = openPalm ? palm(points) : { x: 1 - indexTip.x, y: indexTip.y };
  const placeCursor = (isPinching) => {
    handCursor.style.left = (point.x * experience.clientWidth) + 'px';
    handCursor.style.top = (point.y * experience.clientHeight) + 'px';
    handCursor.classList.add('visible');
    handCursor.classList.toggle('pinch', isPinching);
  };

  if (pinch) {
    if ((engineMotion || soundEnabled) && handedness(primaryIndex >= 0 ? primaryIndex : 0) === speedHandPreference) {
      throttle = THREE.MathUtils.clamp(1 - point.y, 0, 1);
      placeCursor(true);
      state.snapDisabled = true;
      state.lastPinch = true;
      state.rotatePoint = null;
      setGestureCue('speed', `${speedHandPreference} pinch · raise or lower to change speed`);
      return;
    }
    throttle = 0;
    placeCursor(true);
    if (!state.lastPinch) {
      state.pinchStartTime = performance.now();
      state.pinchStartPoint = { ...point };
      state.pinchMoved = false;
      state.snapDisabled = false;
    } else if (state.pinchStartPoint && Math.hypot(point.x - state.pinchStartPoint.x, point.y - state.pinchStartPoint.y) > 0.07) {
      state.pinchMoved = true;
    }
    if (!state.lastPinch) {
      const bounds = canvas.getBoundingClientRect();
      const id = state.hoveredId || selectAt(bounds.left + point.x * bounds.width, bounds.top + point.y * bounds.height);
      if (id && state.hoveredId) openPartView(id);
      else state.hoveredId = null;
    }
    if (state.rotatePoint) {
      modelRoot.rotation.y += (point.x - state.rotatePoint.x) * 4.2;
      modelRoot.rotation.x += (point.y - state.rotatePoint.y) * 2.1;
    }
    state.rotatePoint = point;
    state.lastPinch = true;
    setGestureCue('rotate', partDetailMode
      ? 'Pinch and move · turn ' + (components.find((item) => item.id === selectedId)?.name || 'the component')
      : 'Pinch and move · rotate the model');
    return;
  }

  if (state.lastPinch) {
    state.rotatePoint = null;
    const elapsed = performance.now() - (state.pinchStartTime || 0);
    if (!state.snapDisabled && !state.pinchMoved && !state.hoveredId && !partDetailMode && elapsed <= 260 && performance.now() >= (state.motionCooldownUntil || 0)) {
      setMotion(!engineMotion);
      state.motionCooldownUntil = performance.now() + 850;
      setGestureCue('motion', engineMotion ? 'Quick pinch · model running' : 'Quick pinch · model paused');
    }
    state.pinchStartTime = 0;
    state.pinchStartPoint = null;
  }
  state.lastPinch = false;
  state.snapDisabled = false;
  state.pinchMoved = false;
  if (!engineMotion || !pinches.some((value, index) => value && handedness(index) === speedHandPreference)) throttle = 0;
  if (label === 'Pointing_Up' || openPalm) {
    placeCursor(false);
    const bounds = canvas.getBoundingClientRect();
    const candidate = selectAt(bounds.left + point.x * bounds.width, bounds.top + point.y * bounds.height, false);
    if (candidate && candidate === state.hoverCandidate) {
      if (performance.now() - state.hoverCandidateSince > 140) {
        state.hoveredId = candidate;
        if (selectedId !== candidate) { selectedId = candidate; updateSelection(); }
      }
    } else {
      state.hoverCandidate = candidate;
      state.hoverCandidateSince = performance.now();
      state.hoveredId = null;
    }
    setGestureCue('inspect', state.hoveredId ? 'Part held · pinch to open details' : candidate ? 'Hold your open hand on a part' : 'Open your hand over a part, then pinch');
    return;
  }
  state.hoveredId = null;
  state.hoverCandidate = null;
  handCursor.classList.remove('visible', 'pinch');
  if (hands.length > 1) setGestureCue('move', 'Pinch with both hands to move and zoom');
  else setGestureCue('', 'Pinch to rotate · open your hand over a part to inspect');
}
function stopHandTracking(announce) {
  if (handTracking) {
    const state = handTracking;
    state.running = false;
    state.stream.getTracks().forEach((track) => track.stop());
    state.recognizer.close();
    handTracking = null;
  }
  video.srcObject = null;
  cameraBackdrop.classList.add('hidden');
  cameraLoading.classList.remove('ready');
  drawHands([]);
  handCursor.classList.remove('visible', 'pinch');
  throttle = 0;
  if (soundEnabled) syncObjectSound();
  setGestureMode(false);
  $('#gestureButton').disabled = false;
  if (announce) showToast('Gesture mode closed');
}

function recenterView() {
  modelRoot.rotation.set(0, 0, 0);
  if (partDetailMode) {
    focusModel(1.32, 4.5);
    const shift = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(-0.88);
    camera.position.add(shift);
    controls.target.add(shift);
  } else focusModel();
  controls.update();
  showToast('View recentered');
  playActionCue('reset');
}

function recalibrateGestures() {
  if (!handTracking) return;
  const state = handTracking;
  state.previousSpan = null;
  state.previousMidpoint = null;
  state.rotatePoint = null;
  state.hoveredId = null;
  state.hoverCandidate = null;
  state.pinchStartTime = 0;
  state.pinchStartPoint = null;
  state.pinchMoved = false;
  state.snapDisabled = false;
  state.clutchSince = 0;
  state.clutchActive = false;
  state.filteredHands.clear();
  state.pinchStates.clear();
  handCursor.classList.remove('visible', 'pinch');
  setGestureCue('', 'Baseline reset · relax hands, then begin a new gesture');
  showToast('Gesture baseline reset');
}

function setSoundEnabled(value, feedback = '') {
  if (value && !objectAudio) {
    let available = false;
    try { available = createObjectSound(); } catch (error) { available = false; }
    if (!available) {
      soundEnabled = false;
      syncSoundButton();
      showToast('Audio playback is not available in this browser.', true);
      return false;
    }
  }
  soundEnabled = value;
  if (!value) throttle = 0;
  syncObjectSound();
  if (feedback) showToast(feedback);
  else if (value) showToast('Illustrative ' + soundProfileForObject().label + ' · use How it works for narration');
  else showToast('Object sound muted');
  return true;
}

function playActionCue(kind) {
  if (!soundEnabled || !audioContext) return;
  const notes = { lock: [690, 980], open: [220, 440], power: [180, 720], reset: [420, 640] }[kind] || [520];
  const start = audioContext.currentTime;
  for (const [index, frequency] of notes.entries()) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    const offset = index * 0.055;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.025, start + offset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.12);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.13);
  }
}

function toggleSound() {
  setSoundEnabled(!soundEnabled);
}

function exportFilename(extension) {
  const base = (projectInfo?.name || importedFile?.name?.replace(/\.glb$/i, '') || modelRoot.name || 'voir-object')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voir-object';
  return `${base}.${extension}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createObjectManifest() {
  return {
    schema: 'voir.object-manifest/v1',
    object: {
      name: projectInfo?.name || importedFile?.name?.replace(/\.glb$/i, '') || modelRoot.name,
      description: projectInfo?.notes || '',
      category: projectInfo?.category || 'imported',
      sound_key: projectInfo?.soundKey || inferSoundKey(projectInfo?.name || importedFile?.name || modelRoot.name),
      model_source: importedFile ? 'imported-glb' : projectInfo?.generator || 'local-demo',
      accuracy_note: projectInfo?.generator === 'gemini-research'
        ? 'Research-backed labels with illustrative primitive geometry; verify each part before engineering use.'
        : importedFile ? 'Imported geometry as supplied; source dimensions and part meanings may be unknown.' : 'Illustrative procedural geometry.',
      citations: projectInfo?.sources || [],
    },
    parts: components.map((part) => {
      const group = geometryById.get(part.id);
      return {
        id: part.id,
        mesh_name: part.name,
        summary: part.description || '',
        anchor_local: part.home?.toArray() || (group ? group.position.toArray() : [0, 0, 0]),
        explode_vector: part.explode?.toArray() || [0, 0, 0],
        role: part.description || 'Imported mesh; role not verified.',
        specs: { dimensions: part.dimensions || 'unknown', materials: part.materials || 'unknown', accuracy: part.accuracy || 'unknown' },
        sound_key: part.soundKey || 'ambient',
        sources: part.sources || [],
      };
    }),
  };
}

async function exportManifest() {
  downloadBlob(new Blob([JSON.stringify(createObjectManifest(), null, 2)], { type: 'application/json' }), exportFilename('manifest.json'));
  showToast('Object manifest saved');
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function safeSourceUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch (error) { return ''; }
}

function exportResearchSheet() {
  const manifest = createObjectManifest();
  const sources = manifest.object.citations || [];
  const parts = manifest.parts.map((part) => `<article><h2>${escapeHtml(part.mesh_name)}</h2><p>${escapeHtml(part.summary)}</p><small>${escapeHtml(part.specs.dimensions)} · ${escapeHtml(part.specs.materials)} · ${escapeHtml(part.specs.accuracy)}</small></article>`).join('');
  const links = sources.map((source) => safeSourceUrl(source.url) ? `<li><a href="${escapeHtml(safeSourceUrl(source.url))}">${escapeHtml(source.title)}</a></li>` : '').join('');
  const image = projectInfo?.imageDataUrl ? `<img src="${projectInfo.imageDataUrl}" alt="Object reference" />` : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(manifest.object.name)} · FORM study</title><style>body{max-width:850px;margin:50px auto;padding:0 28px;color:#161a1a;font:16px/1.55 system-ui,sans-serif}header{border-bottom:2px solid #162322;padding-bottom:20px}small,.meta{color:#5c6866}img{display:block;max-width:280px;max-height:280px;object-fit:contain;margin:22px 0}section{display:grid;grid-template-columns:1fr 1fr;gap:12px}article{break-inside:avoid;padding:14px;border:1px solid #cbd2d0;border-radius:8px}article h2{font-size:18px;margin:0 0 8px}article p{margin:0 0 9px}a{color:#14675f}@media(max-width:600px){body{margin:22px auto}section{grid-template-columns:1fr}}@media print{body{margin:0 auto}a{color:inherit}}</style></head><body><header><p class="meta">FORM · OBJECT RESEARCH SHEET</p><h1>${escapeHtml(manifest.object.name)}</h1><p>${escapeHtml(manifest.object.description || 'No description supplied.')}</p><p class="meta">${escapeHtml(manifest.object.accuracy_note)}</p></header>${image}<h2>Part inventory</h2><section>${parts}</section><h2>Research sources</h2>${links ? `<ul>${links}</ul>` : '<p>No citations were returned for this study.</p>'}<p class="meta">Generated from the current browser study. Use your browser print dialog to save as PDF.</p></body></html>`;
  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), exportFilename('html'));
  showToast('Research sheet saved · open it to print or save PDF');
}

async function exportGlb() {
  const exportRoot = modelRoot.clone(true);
  const hologramObjects = [];
  exportRoot.traverse((object) => {
    if (object.userData.isHologramPoint || object.userData.isHologramShell) hologramObjects.push(object);
    else object.visible = true;
  });
  for (const object of hologramObjects) object.parent?.remove(object);
  try {
    const data = await new GLTFExporter().parseAsync(exportRoot, { binary: true, onlyVisible: true });
    downloadBlob(new Blob([data], { type: 'model/gltf-binary' }), exportFilename('glb'));
    showToast('GLB model exported');
  } catch (error) {
    showToast(error.message || 'Could not export this model.', true);
  }
}

function drawMediaCover(context, media, width, height, mirror = false) {
  const mediaWidth = media.videoWidth || media.width;
  const mediaHeight = media.videoHeight || media.height;
  if (!mediaWidth || !mediaHeight) return;
  const scale = Math.max(width / mediaWidth, height / mediaHeight);
  const drawWidth = mediaWidth * scale;
  const drawHeight = mediaHeight * scale;
  context.save();
  if (mirror) { context.translate(width, 0); context.scale(-1, 1); }
  context.drawImage(media, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  context.restore();
}

function drawGestureOverlay(context, width, height) {
  context.save();
  context.translate(width, 0);
  context.scale(-1, 1);
  context.drawImage(handCanvas, 0, 0, width, height);
  context.restore();
}

function drawViewportCanvas(context, source, width, height) {
  context.save();
  context.filter = hologramEnabled ? 'none' : 'grayscale(1) contrast(1.08)';
  context.drawImage(source, 0, 0, width, height);
  context.restore();
}

function renderClipFrame(now) {
  if (clipRecorder?.state !== 'recording' || now - lastClipFrame < 33) return;
  lastClipFrame = now;
  const source = pepperGhostEnabled ? pepperCanvas : canvas;
  if (clipCanvas.width !== source.width || clipCanvas.height !== source.height) {
    clipCanvas.width = source.width;
    clipCanvas.height = source.height;
  }
  if (handTracking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !pepperGhostEnabled) {
    drawMediaCover(clipContext, video, clipCanvas.width, clipCanvas.height, true);
    drawGestureOverlay(clipContext, clipCanvas.width, clipCanvas.height);
  } else {
    clipContext.fillStyle = hologramEnabled ? '#000' : '#080d10';
    clipContext.fillRect(0, 0, clipCanvas.width, clipCanvas.height);
  }
  drawViewportCanvas(clipContext, source, clipCanvas.width, clipCanvas.height);
}

function captureScreenshot() {
  const source = pepperGhostEnabled ? pepperCanvas : canvas;
  const output = document.createElement('canvas');
  output.width = source.width;
  output.height = source.height;
  const context = output.getContext('2d');
  if (handTracking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !pepperGhostEnabled) {
    drawMediaCover(context, video, output.width, output.height, true);
    drawGestureOverlay(context, output.width, output.height);
  } else {
    context.fillStyle = hologramEnabled ? '#000' : '#080d10';
    context.fillRect(0, 0, output.width, output.height);
  }
  drawViewportCanvas(context, source, output.width, output.height);
  output.toBlob((blob) => {
    if (!blob) { showToast('Screenshot capture failed.', true); return; }
    downloadBlob(blob, exportFilename('png'));
    showToast('3D view screenshot saved');
  }, 'image/png');
}

function toggleClipRecording() {
  const button = $('#recordClipButton');
  if (clipRecorder?.state === 'recording') {
    clipRecorder.stop();
    button.classList.remove('active');
    button.querySelector('span').textContent = 'Record clip';
    return;
  }
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    showToast('Clip recording is not available in this browser.', true);
    return;
  }
  try {
    clipChunks = [];
    clipRecorder = new MediaRecorder(clipCanvas.captureStream(30), { mimeType: 'video/webm' });
    clipRecorder.ondataavailable = (event) => { if (event.data.size) clipChunks.push(event.data); };
    clipRecorder.onstop = () => {
      if (clipChunks.length) downloadBlob(new Blob(clipChunks, { type: 'video/webm' }), exportFilename('webm'));
      clipChunks = [];
      showToast('3D clip saved');
    };
    clipRecorder.start(250);
    renderClipFrame(performance.now());
    button.classList.add('active');
    button.querySelector('span').textContent = 'Stop recording';
    showToast('Recording 3D view · select Stop recording when ready');
  } catch (error) {
    showToast(error.message || 'Could not start recording.', true);
  }
}

function askPartByVoice() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { showToast('Voice questions are not supported in this browser.', true); return; }
  if (activeQuestionRecognizer) {
    activeQuestionRecognizer.stop();
    activeQuestionRecognizer = null;
    $('#askPartButton span').textContent = 'Ask about this part';
    return;
  }
  const part = components.find((item) => item.id === selectedId);
  if (!part) { showToast('Select a part before asking a question.', true); return; }
  const recognition = new Recognition();
  recognition.lang = navigator.language || 'en-US';
  recognition.continuous = false;
  recognition.interimResults = false;
  activeQuestionRecognizer = recognition;
  $('#askPartButton span').textContent = 'Listening… tap to cancel';
  $('#partAnswer').textContent = 'Ask a question about ' + part.name + '.';
  $('#partAnswer').classList.remove('hidden');
  recognition.onresult = async (event) => {
    const question = event.results?.[0]?.[0]?.transcript?.trim();
    if (!question) return;
    const button = $('#askPartButton');
    button.disabled = true;
    button.querySelector('span').textContent = 'Researching…';
    $('#partAnswer').textContent = `Question: “${question}” · checking sources…`;
    const questionController = new AbortController();
    activeQuestionController = questionController;
    try {
      const response = await fetch('/api/ask', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: questionController.signal,
        body: JSON.stringify({
          object_name: projectInfo?.name || modelRoot.name,
          object_summary: projectAnalysis?.summary || projectInfo?.notes || '',
          part_name: part.name,
          part_description: part.description || '',
          question,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Could not get an answer.');
      const paragraph = document.createElement('span');
      paragraph.textContent = data.answer;
      const answer = $('#partAnswer');
      answer.replaceChildren(paragraph);
      if (data.limitations?.length) {
        const note = document.createElement('small');
        note.textContent = data.limitations.join(' · ');
        answer.append(note);
      }
      for (const source of data.sources || []) {
        const sourceUrl = safeSourceUrl(source.url);
        if (!sourceUrl) continue;
        const link = document.createElement('a');
        link.href = sourceUrl; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = source.title;
        answer.append(link);
      }
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        window.speechSynthesis.cancel();
        const spoken = new SpeechSynthesisUtterance(data.answer);
        spoken.rate = 1;
        window.speechSynthesis.speak(spoken);
      }
    } catch (error) {
      if (error.name !== 'AbortError') $('#partAnswer').textContent = error.message || 'Could not answer this question.';
    } finally {
      if (activeQuestionController === questionController) activeQuestionController = null;
      button.disabled = false;
      button.querySelector('span').textContent = 'Ask about this part';
    }
  };
  recognition.onerror = (event) => {
    $('#partAnswer').textContent = event.error === 'not-allowed' ? 'Microphone permission was denied.' : 'I could not hear that. Try again in a quieter place.';
    $('#partAnswer').classList.remove('hidden');
  };
  recognition.onend = () => {
    if (activeQuestionRecognizer !== recognition) return;
    activeQuestionRecognizer = null;
    if ($('#askPartButton').querySelector('span').textContent.startsWith('Listening')) $('#askPartButton').querySelector('span').textContent = 'Ask about this part';
  };
  try { recognition.start(); }
  catch (error) { activeQuestionRecognizer = null; $('#askPartButton span').textContent = 'Ask about this part'; showToast('Could not start voice recognition.', true); }
}

function stopPartQuestion() {
  if (activeQuestionRecognizer) {
    const recognition = activeQuestionRecognizer;
    activeQuestionRecognizer = null;
    recognition.stop();
  }
  activeQuestionController?.abort();
  activeQuestionController = null;
  window.speechSynthesis?.cancel();
  const button = $('#askPartButton');
  if (button) {
    button.disabled = false;
    button.querySelector('span').textContent = 'Ask about this part';
  }
}

function resetExperience() {
  if (projectAwaitingModel) { returnToDemo(); return; }
  closePartView();
  if (importedFile || projectInfo?.generator) {
    modelRoot.rotation.set(0, 0, 0);
    for (const item of components) {
      const group = geometryById.get(item.id);
      if (group) group.position.copy(item.home);
    }
  } else {
    buildV8();
    $('#sceneTitle').innerHTML = 'V8 <span>ENGINE</span>';
    $('#sceneTitle').dataset.imported = '';
    $('#sceneType').textContent = '3D MODEL';
    $('#sceneSubtitle').textContent = 'Pinch to rotate · two hands to move and scale';
  }
  exploded = false;
  explosionAmount = 0;
  setHologram(false);
  setXray(false);
  setMotion(false);
  $('#explodeButton').classList.remove('active');
  $('#explodeButton span').textContent = 'Explode';
  selectedId = components[0]?.id || 'full-engine';
  $('#partsDrawer').classList.add('hidden');
  $('#partSearchInput').value = '';
  updatePartCount();
  updateSelection();
  focusModel();
  syncSoundButton();
  updateStatus('Model ready', 'View reset · Space');
}

$('#gestureButton').addEventListener('click', async () => {
  if (handTracking) { stopHandTracking(true); return; }
  try { await startHandTracking(); }
  catch (error) { setGestureMode(false); showToast(error.message || 'Camera access failed.', true); $('#gestureButton').disabled = false; }
});
$('#exitGestureButton').addEventListener('click', () => stopHandTracking(true));
$('#recenterButton').addEventListener('click', recenterView);
$('#calibrateButton').addEventListener('click', recalibrateGestures);
$('#explodeButton').addEventListener('click', () => setExploded(!exploded));
$('#hologramButton').addEventListener('click', () => setHologram());
$('#motionButton').addEventListener('click', () => setMotion(!engineMotion));
$('#xrayButton').addEventListener('click', () => setXray());
$('#soundButton').addEventListener('click', toggleSound);
$('#customSoundButton').addEventListener('click', () => $('#soundFileInput').click());
$('#partsButton').addEventListener('click', () => {
  const open = $('#partsDrawer').classList.contains('hidden');
  $('#partsDrawer').classList.toggle('hidden', !open);
  if (open) { renderPartsDrawer(); $('#partSearchInput').focus(); }
});
$('#closePartsButton').addEventListener('click', () => $('#partsDrawer').classList.add('hidden'));
$('#partSearchInput').addEventListener('input', renderPartsDrawer);
$('#handPreferenceButton').addEventListener('click', () => {
  speedHandPreference = speedHandPreference === 'Left' ? 'Right' : 'Left';
  $('#handPreferenceButton').textContent = `Speed hand: ${speedHandPreference.toLowerCase()}`;
  try { localStorage.setItem('voir-speed-hand', speedHandPreference); } catch (error) { /* optional preference */ }
  showToast(`${speedHandPreference} hand controls speed`);
});
$('#pepperGhostButton').addEventListener('click', () => togglePepperGhost());
$('#qualityButton').addEventListener('click', setQuality);
$('#exportGlbButton').addEventListener('click', exportGlb);
$('#exportManifestButton').addEventListener('click', exportManifest);
$('#screenshotButton').addEventListener('click', captureScreenshot);
$('#recordClipButton').addEventListener('click', toggleClipRecording);
$('#exportResearchSheetButton').addEventListener('click', exportResearchSheet);
$('#askPartButton').addEventListener('click', askPartByVoice);
$('#moreControlsButton').addEventListener('click', () => {
  const open = $('#moreControls').classList.contains('hidden');
  $('#moreControls').classList.toggle('hidden', !open);
  $('#moreControlsButton').setAttribute('aria-expanded', String(open));
});
for (const id of ['hologramButton', 'xrayButton', 'soundButton', 'customSoundButton', 'pepperGhostButton', 'qualityButton', 'exportGlbButton', 'exportManifestButton', 'exportResearchSheetButton', 'screenshotButton', 'recordClipButton']) {
  $('#' + id).addEventListener('click', () => {
    $('#moreControls').classList.add('hidden');
    $('#moreControlsButton').setAttribute('aria-expanded', 'false');
  }, { capture: true });
}
document.addEventListener('pointerdown', (event) => {
  if (event.target.closest('#moreControls, #moreControlsButton')) return;
  $('#moreControls').classList.add('hidden');
  $('#moreControlsButton').setAttribute('aria-expanded', 'false');
});
$('#soundFileInput').addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (objectAudio) objectAudio.pause();
  if (objectAudioUrl) URL.revokeObjectURL(objectAudioUrl);
  clearGeneratedSound();
  objectAudioUrl = URL.createObjectURL(file);
  objectAudio = new Audio(objectAudioUrl);
  objectAudio.loop = true;
  objectAudio.preload = 'auto';
  soundEnabled = true;
  syncObjectSound();
  showToast('Sound attached · plays until muted');
  event.target.value = '';
});
$('#howButton').addEventListener('click', () => showHowPanel());
$('#closeHowButton').addEventListener('click', () => showHowPanel(false));
$('#previousStepButton').addEventListener('click', () => updateGuide(guideStep - 1));
$('#nextStepButton').addEventListener('click', () => updateGuide(guideStep + 1));
$('#narrateStepButton').addEventListener('click', speakGuideStep);
$('#createObjectButton').addEventListener('click', openProjectDialog);
$('#closeProjectButton').addEventListener('click', closeProjectDialog);
$('#closeProjectScrim').addEventListener('click', closeProjectDialog);
$('#chooseModelButton').addEventListener('click', () => { closeProjectDialog(); $('#modelFileInput').click(); });
$('#emptyImportButton').addEventListener('click', () => $('#modelFileInput').click());
$('#emptyDemoButton').addEventListener('click', returnToDemo);
$('#generateObjectButton').addEventListener('click', createObjectFromForm);
$('#generateReferenceImageButton').addEventListener('click', generateReferenceImage);
$('#removeReferenceImageButton').addEventListener('click', removeReferenceImage);
document.querySelectorAll('.prompt-examples [data-prompt]').forEach((button) => {
  button.addEventListener('click', () => {
    $('#projectNameInput').value = button.textContent.trim();
    $('#projectBriefInput').value = button.dataset.prompt;
    $('#projectBriefInput').focus();
  });
});
$('#projectBriefInput').addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') createObjectFromForm();
});
$('#projectNameInput').addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') createObjectFromForm();
});
$('#referenceFilesInput').addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  referenceFiles = file ? [file] : [];
  generatedReferenceImage = null;
  if (file) {
    showReferenceImage(URL.createObjectURL(file), file.name + ' · sent to Gemini when you create');
    $('#referenceStatus').textContent = 'Image selected locally. It is sent to Gemini when you create the study.';
  }
});
$('#resetButton').addEventListener('click', resetExperience);
$('#importModelButton').addEventListener('click', () => $('#modelFileInput').click());
$('#modelFileInput').addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  if (file) importModel(file);
  event.target.value = '';
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('#moreControls').classList.contains('hidden')) {
    $('#moreControls').classList.add('hidden');
    $('#moreControlsButton').setAttribute('aria-expanded', 'false');
    return;
  }
  if (event.key === 'Escape' && !$('#projectOverlay').classList.contains('hidden')) { closeProjectDialog(); return; }
  if (event.key === 'Escape' && partDetailMode) { closePartView(); return; }
  if (event.key === 'Escape' && !$('#howPanel').classList.contains('hidden')) { showHowPanel(false); return; }
  if (!$('#projectOverlay').classList.contains('hidden')) return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLButtonElement) return;
  if (event.key.toLowerCase() === 'g') $('#gestureButton').click();
  if (event.key.toLowerCase() === 'e') setExploded(!exploded);
  if (event.key.toLowerCase() === 'h') setHologram();
  if (event.key.toLowerCase() === 'm') toggleSound();
  if (event.key.toLowerCase() === 'x') setXray();
  if (event.key.toLowerCase() === 'r') recenterView();
  if (event.key === 'Escape') {
    if (handTracking) stopHandTracking(true);
  }
  if (event.key === 'Enter' && !event.repeat) setMotion(!engineMotion);
  if (event.code === 'Space') { event.preventDefault(); resetExperience(); }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (handTracking) stopHandTracking(false);
  if (engineMotion) setMotion(false);
  if (window.speechSynthesis) window.speechSynthesis.cancel();
});

buildV8();
$('#handPreferenceButton').textContent = `Speed hand: ${speedHandPreference.toLowerCase()}`;
syncSoundButton();
focusModel();
updateStatus('Model ready', 'Ready to explore');
