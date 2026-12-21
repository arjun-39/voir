import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';

const $ = (selector) => document.querySelector(selector);
const experience = $('#experience');
const canvas = $('#sceneCanvas');
const video = $('#handVideo');
const handCanvas = $('#gestureLandmarks');
const handCursor = $('#handCursor');
const gestureHud = $('#gestureHud');
const cameraLoading = $('#cameraLoading');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070a);
scene.fog = new THREE.FogExp2(0x05070a, 0.02);
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(5.2, 3.1, 6.2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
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
let guideStep = 0;
let guideAuto = false;
let objectAudio = null;
let objectAudioUrl = null;
let soundEnabled = false;
let audioContext = null;
let engineAudioGain = null;
let engineAudioFilter = null;
let engineOscillators = [];
let lastAudioUpdate = 0;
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
function addPart(id, name, explode, build, description) {
  const group = new THREE.Group();
  group.name = name;
  group.userData.componentId = id;
  modelRoot.add(group);
  geometryById.set(id, group);
  const component = {
    id, name, home: group.position.clone(), explode: new THREE.Vector3(explode[0], explode[1], explode[2]).multiplyScalar(0.58), description,
    source: 'Procedural demo', dimensions: 'Illustrative scale', materials: 'Procedural PBR metal', accuracy: 'Illustrative geometry',
  };
  build(group);
  component.home.copy(group.position);
  components.push(component);
  return group;
}
function cylinderAlongX(parent, radius, length, x, y, z, material) {
  return addCylinder(parent, radius, length, [x, y, z], material, [1, 0, 0]);
}

function buildV8() {
  clearObjectAudio();
  modelRoot.clear();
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

function updatePartCount() {
  $('#partCount').textContent = components.length + ' PARTS';
  $('#sceneStatus').classList.toggle('is-imported', !!importedFile);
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
  $('#selectedName').textContent = part ? part.name.toUpperCase() : (importedFile ? 'FULL MODEL' : 'FULL ENGINE');
  $('#focusName').textContent = part ? part.name : 'Full model';
  $('#focusLabel').classList.toggle('hidden', !part || selectedId === 'full-engine' || partDetailMode);
  if (partDetailMode && part) updatePartPanel(part);
}

function updatePartPanel(part) {
  $('#partTitle').textContent = part.name;
  $('#partDescription').textContent = part.description || 'Imported component from the selected 3D model.';
  $('#partSource').textContent = part.source || 'Imported GLB';
  $('#partDimensions').textContent = part.dimensions || 'Model units unknown';
  $('#partMaterials').textContent = part.materials || 'Not named in source file';
  $('#partAccuracy').textContent = part.accuracy || 'Imported as supplied';
}

function openPartView(id) {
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
}

function closePartView() {
  if (!partDetailMode) return;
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
  guideAuto = !!open && engineMotion && !importedFile;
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
  const label = importedFile && !objectAudio ? 'Add sound' : soundEnabled ? 'Sound on' : 'Sound';
  button.querySelector('span').textContent = label;
  button.title = importedFile && !objectAudio
    ? 'Attach a sound file to this model'
    : 'Sound plays while model motion is running';
}

function createEngineSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (audioContext || !AudioContextClass) return;
  audioContext = new AudioContextClass();
  engineAudioFilter = audioContext.createBiquadFilter();
  engineAudioFilter.type = 'lowpass';
  engineAudioFilter.frequency.value = 220;
  engineAudioFilter.Q.value = 0.7;
  engineAudioGain = audioContext.createGain();
  engineAudioGain.gain.value = 0;
  engineAudioFilter.connect(engineAudioGain);
  engineAudioGain.connect(audioContext.destination);
  for (const [frequency, type, volume] of [[46, 'sawtooth', 0.045], [92, 'triangle', 0.022], [138, 'sawtooth', 0.012]]) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    oscillator.connect(gain);
    gain.connect(engineAudioFilter);
    oscillator.start();
    engineOscillators.push(oscillator);
  }
}

function clearObjectAudio() {
  if (objectAudio) objectAudio.pause();
  objectAudio = null;
  if (objectAudioUrl) URL.revokeObjectURL(objectAudioUrl);
  objectAudioUrl = null;
  soundEnabled = false;
  syncObjectSound();
}

function syncObjectSound() {
  if (objectAudio) {
    if (soundEnabled && engineMotion) objectAudio.play().catch(() => {});
    else objectAudio.pause();
  }
  if (audioContext && engineAudioGain) {
    if (audioContext.state === 'suspended' && soundEnabled) audioContext.resume().catch(() => {});
    const target = soundEnabled && engineMotion && !importedFile ? 0.12 : 0;
    engineAudioGain.gain.setTargetAtTime(target, audioContext.currentTime, 0.22);
    const speed = 1 + throttle * 0.72;
    engineOscillators.forEach((oscillator, index) => oscillator.frequency.setTargetAtTime([46, 92, 138][index] * speed, audioContext.currentTime, 0.12));
  }
  syncSoundButton();
}

function setModelReady(ready) {
  projectAwaitingModel = !ready;
  experience.classList.toggle('no-model', !ready);
  modelRoot.visible = ready;
  controls.enabled = ready;
  $('#emptyProject').classList.toggle('hidden', ready);
  for (const id of ['gestureButton', 'explodeButton', 'hologramButton', 'motionButton', 'xrayButton', 'soundButton']) $( '#' + id).disabled = !ready;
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
  $('#projectNameInput').value = '';
  $('#projectBriefInput').value = '';
  $('#referenceFilesInput').value = '';
  $('#referenceFileLabel').textContent = 'Add reference images';
  $('#referenceStatus').textContent = 'Images are sent only after you choose Analyze. Gemini setup is optional.';
  $('#analysisResult').classList.add('hidden');
  $('#analysisResult').textContent = '';
  $('#projectOverlay').classList.remove('hidden');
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
  box.classList.remove('hidden');
}

async function analyzeReferenceImages() {
  const button = $('#analyzeReferencesButton');
  if (!referenceFiles.length) {
    $('#referenceStatus').textContent = 'Choose one or more PNG, JPG, or WEBP images first.';
    return;
  }
  if (referenceFiles.length > 12) {
    $('#referenceStatus').textContent = 'Choose up to 12 images.';
    return;
  }
  const payload = new FormData();
  referenceFiles.forEach((file) => payload.append('images', file));
  button.disabled = true;
  button.textContent = 'Analyzing…';
  $('#referenceStatus').textContent = 'Sending selected images to the configured Gemini backend…';
  try {
    const response = await fetch('/api/analyze', { method: 'POST', body: payload });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || 'Reference analysis is unavailable.');
    projectAnalysis = data;
    renderAnalysis(data);
    $('#referenceStatus').textContent = 'Analysis ready · suggestions are evidence-tagged and still need review.';
  } catch (error) {
    $('#referenceStatus').textContent = error.message || 'Could not analyze these images.';
  } finally {
    button.disabled = false;
    button.textContent = 'Analyze images with Gemini';
  }
}

function createWorkspace() {
  const name = $('#projectNameInput').value.trim();
  const notes = $('#projectBriefInput').value.trim();
  if (!name && !notes && !referenceFiles.length && !projectAnalysis) {
    $('#referenceStatus').textContent = 'Add an object name, a short description, or reference images first.';
    return;
  }
  projectInfo = { name: name || projectAnalysis?.subject || 'Untitled object', notes };
  if (handTracking) stopHandTracking(false);
  showHowPanel(false);
  closePartView();
  setMotion(false);
  setModelReady(false);
  $('#sceneTitle').textContent = projectInfo.name.toUpperCase();
  $('#sceneType').textContent = 'NEW OBJECT';
  $('#sceneSubtitle').textContent = 'Add a 3D model or prepare references';
  $('#emptyProjectTitle').textContent = projectInfo.name;
  $('#emptyProjectText').textContent = projectAnalysis
    ? 'Gemini found ' + (projectAnalysis.components?.length || 0) + ' candidate parts. These image-based suggestions are not 3D geometry. Import a GLB to explore the object.'
    : 'Your notes and references are ready. Add a GLB model to explore the object in 3D; this workspace does not generate geometry from photos or text yet.';
  closeProjectDialog();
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
  exploded = next;
  $('#explodeButton').classList.toggle('active', exploded);
  $('#explodeButton span').textContent = exploded ? 'Assemble' : 'Explode';
  updateStatus(exploded ? 'Assembly exploded' : 'Model ready', exploded ? 'Parts separated for inspection' : 'Ready to explore');
}

function componentTriangles(group) {
  group.updateWorldMatrix(true, true);
  const toGroup = group.matrixWorld.clone().invert();
  const triangles = [];
  let totalArea = 0;
  group.traverse((object) => {
    if (!object.isMesh || !object.geometry?.attributes?.position || object.userData.isHologramPoint) return;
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

function buildHologram() {
  if (hologramReady) return;
  const distributable = components.map((component) => {
    const group = geometryById.get(component.id);
    return { component, group, ...componentTriangles(group) };
  }).filter((item) => item.group && item.totalArea > 0);
  const totalArea = distributable.reduce((sum, item) => sum + item.totalArea, 0);
  if (!distributable.length || totalArea <= 0) throw new Error('This model has no triangle surfaces to turn into a hologram.');
  const totalPoints = 1_100_000;
  let used = 0;
  for (let index = 0; index < distributable.length; index++) {
    const item = distributable[index];
    item.component.localBounds = new THREE.Box3().setFromObject(item.group).applyMatrix4(item.group.matrixWorld.clone().invert());
    const count = index === distributable.length - 1
      ? totalPoints - used
      : Math.floor(totalPoints * item.totalArea / totalArea);
    used += createHologramPoints(item.group, item.component, count, index);
  }
  hologramReady = true;
  $('#hologramButton').classList.add('active');
  $('#hologramButton span').textContent = 'Solid view';
  showToast('Hologram ready · 1.1 million points');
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
  $('#hologramButton').classList.toggle('active', next);
  $('#hologramButton span').textContent = next ? 'Solid view' : 'Hologram';
  updateStatus(next ? 'Hologram view' : 'Model ready', next ? '1.1 million points · press again for solid view' : 'Ready to explore');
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
    if (!importedFile) {
      const crank = geometryById.get('crank');
      if (crank) crank.rotation.x += delta * (1.2 + throttle * 2.2);
      for (const item of pistonSliders) item.slider.position.y = item.homeY + Math.sin(engineTime + item.phase) * (0.105 + throttle * 0.035);
    } else if (!modelActions.length) {
      modelRoot.rotation.y += delta * (0.22 + throttle * 0.48);
    }
    warm.intensity = 18 + (Math.sin(engineTime * 3) + 1) * 4;
    if (guideAuto && !$('#howPanel').classList.contains('hidden')) {
      const nextGuideStep = Math.floor(engineTime / 5) % v8GuideSteps.length;
      if (nextGuideStep !== guideStep) updateGuide(nextGuideStep);
    }
  } else {
    if (throttle) throttle = 0;
    warm.intensity += (22 - warm.intensity) * delta * 0.8;
  }
  if (audioContext && engineAudioGain && soundEnabled && engineMotion && now - lastAudioUpdate > 150) {
    lastAudioUpdate = now;
    const speed = 1 + throttle * 0.72;
    engineOscillators.forEach((oscillator, index) => oscillator.frequency.setTargetAtTime([46, 92, 138][index] * speed, audioContext.currentTime, 0.12));
  }
  halo.rotation.z += delta * 0.055;
  haloTwo.rotation.y -= delta * 0.035;
  updateExplosion(delta);
  updateModelVisuals(delta);
  renderer.render(scene, camera);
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
  const runningDetail = modelActions.length ? 'Playing animation from the GLB' : importedFile ? 'Showcase turntable · visual motion only' : 'Mechanism animation · not a physics simulation';
  updateStatus(value ? 'Motion playing' : (exploded ? 'Assembly exploded' : 'Model ready'), value ? runningDetail : 'Ready to explore');
  syncObjectSound();
  if (value && !importedFile && $('#howPanel').classList.contains('hidden') === false) guideAuto = true;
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
  components.push({
    id, name: raw, home: group.position.clone(), explode: offset,
    description: 'Imported from your 3D model. The source file does not provide a verified explanation for this part.',
    source: 'Imported GLB', dimensions: 'Scale units unknown',
    materials: materialNames.size ? [...materialNames].slice(0, 3).join(', ') : 'Not named in source file',
    accuracy: 'Imported as supplied',
  });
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
    modelRoot.clear();
    geometryById.clear();
    components.length = 0;
    pistonSliders.length = 0;
    partDetailMode = false;
    detailVisibility = null;
    $('#partPanel').classList.add('hidden');
    hologramEnabled = false;
    hologramMix = 0;
    hologramReady = false;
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
  gestureHud.classList.toggle('hidden', !active);
  $('#gestureButton').classList.toggle('active', active);
  $('#gestureButton span:nth-child(2)').textContent = active ? 'Gesture active' : 'Gesture mode';
  if (message) $('#gestureText').textContent = message;
  if (active) updateStatus('Waiting for hands', 'Show one or both hands');
  else if (!exploded) updateStatus('Model ready', 'Ready to explore');
}
async function startHandTracking() {
  const button = $('#gestureButton');
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is not available in this browser.');
  button.disabled = true;
  setGestureMode(true, 'Starting hand tracking…');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
  video.srcObject = stream;
  try {
    await video.play();
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/+esm');
    const fileset = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm');
    const recognizer = await vision.GestureRecognizer.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', delegate: 'GPU' },
      runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.57, minHandPresenceConfidence: 0.54, minTrackingConfidence: 0.52,
    });
    handTracking = {
      stream, recognizer, running: true, previousSpan: null, previousMidpoint: null,
      lastPinch: false, rotatePoint: null, hoveredId: null,
      hoverCandidate: null, hoverCandidateSince: 0, filteredHands: new Map(), pinchStates: new Map(),
      bothFistsSince: null, bothFistsTriggered: false, lastFistAction: 0, lastRun: 0,
    };
    cameraLoading.classList.add('ready');
    button.disabled = false;
    $('#gestureText').textContent = 'Tracking ready · move your hands into view';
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
  requestAnimationFrame((time) => {
    if (!state.running || handTracking !== state) return;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && time - state.lastRun > 55) {
      state.lastRun = time;
      try { processGestures(state.recognizer.recognizeForVideo(video, time), state); }
      catch (error) { $('#gestureText').textContent = 'Tracking paused · show your hands clearly'; }
    }
    trackHands(state);
  });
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
    ctx.lineWidth = Math.max(1.7, width * 0.004);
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
      ctx.arc(point.x * width, point.y * height, Math.max(2, width * 0.006), 0, Math.PI * 2);
      ctx.fill();
    });
  }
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
    state.bothFistsSince = null;
    state.bothFistsTriggered = false;
    if (throttle) {
      throttle = 0;
      if (soundEnabled) syncObjectSound();
    }
    handCursor.classList.remove('visible', 'pinch');
    $('#gestureText').textContent = 'Show your hands to begin';
    return;
  }
  state.filteredHands ||= new Map();
  state.pinchStates ||= new Map();
  const handedness = (index) => result.handednesses?.[index]?.[0]?.categoryName || 'hand-' + index;
  const alpha = 0.46;
  const hands = rawHands.map((points, index) => {
    const key = handedness(index);
    const previous = state.filteredHands.get(key);
    const filtered = !previous || previous.length !== points.length
      ? points.map((point) => ({ x: point.x, y: point.y, z: point.z || 0 }))
      : points.map((point, pointIndex) => ({
        x: previous[pointIndex].x + (point.x - previous[pointIndex].x) * alpha,
        y: previous[pointIndex].y + (point.y - previous[pointIndex].y) * alpha,
        z: previous[pointIndex].z + ((point.z || 0) - previous[pointIndex].z) * alpha,
      }));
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
  const labels = hands.map((_, index) => category(index));
  const pinches = hands.map((points, index) => isPinch(points, index));
  const bothFists = hands.length > 1 && labels.slice(0, 2).every((label) => label === 'Closed_Fist');

  if (bothFists) {
    if (state.bothFistsSince == null) state.bothFistsSince = performance.now();
    const now = performance.now();
    if (!state.bothFistsTriggered && now - state.bothFistsSince > 620 && now - (state.lastFistAction || 0) > 1150) {
      state.bothFistsTriggered = true;
      state.lastFistAction = now;
      if (partDetailMode) closePartView();
      else setExploded(!exploded);
      $('#gestureText').textContent = exploded ? 'Two fists · assembly separated' : 'Two fists · assembly restored';
      handCursor.classList.remove('visible', 'pinch');
    } else if (!state.bothFistsTriggered) {
      $('#gestureText').textContent = 'Hold both fists to separate or assemble';
    }
    state.previousSpan = null;
    state.previousMidpoint = null;
    state.lastPinch = false;
    state.rotatePoint = null;
    throttle = 0;
    if (soundEnabled) syncObjectSound();
    return;
  }
  state.bothFistsSince = null;
  state.bothFistsTriggered = false;

  const leftPinch = hands.some((points, index) => handedness(index) === 'Left' && pinches[index]);
  const nextThrottle = engineMotion && leftPinch ? 1 : 0;
  if (nextThrottle !== throttle) {
    throttle = nextThrottle;
    if (soundEnabled) syncObjectSound();
  }
  if (hands.length > 1 && pinches.slice(0, 2).every(Boolean)) {
    const first = palm(hands[0]);
    const second = palm(hands[1]);
    const span = Math.hypot(first.x - second.x, first.y - second.y);
    const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    if (state.previousSpan != null && state.previousMidpoint) {
      const delta = span - state.previousSpan;
      const vector = camera.position.clone().sub(controls.target);
      vector.multiplyScalar(THREE.MathUtils.clamp(1 - delta * 1.7, 0.92, 1.08));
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
    $('#gestureText').textContent = 'Two pinches · move the model or spread to scale';
    return;
  }
  state.previousSpan = null;
  state.previousMidpoint = null;

  const primaryIndex = hands.length === 1 ? 0 : hands.findIndex((_, index) => pinches[index]);
  const points = hands[primaryIndex >= 0 ? primaryIndex : 0];
  const label = category(primaryIndex >= 0 ? primaryIndex : 0);
  const indexTip = points[8];
  const pinch = pinches[primaryIndex >= 0 ? primaryIndex : 0];
  const point = { x: 1 - indexTip.x, y: indexTip.y };
  const placeCursor = (isPinching) => {
    handCursor.style.left = (point.x * experience.clientWidth) + 'px';
    handCursor.style.top = (point.y * experience.clientHeight) + 'px';
    handCursor.classList.add('visible');
    handCursor.classList.toggle('pinch', isPinching);
  };

  if (hands.length === 1 && label === 'Closed_Fist') {
    if (partDetailMode) closePartView();
    else if (exploded) setExploded(false);
    state.lastPinch = false;
    state.rotatePoint = null;
    handCursor.classList.remove('visible', 'pinch');
    $('#gestureText').textContent = 'Fist · back to the full assembly';
    return;
  }

  if (pinch) {
    placeCursor(true);
    if (engineMotion && handedness(primaryIndex >= 0 ? primaryIndex : 0) === 'Left') {
      state.lastPinch = false;
      state.rotatePoint = null;
      $('#gestureText').textContent = 'Left pinch · throttle up';
      return;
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
    $('#gestureText').textContent = partDetailMode
      ? 'Pinch and move · turn ' + (components.find((item) => item.id === selectedId)?.name || 'the component')
      : 'Pinch and move · rotate the model';
    return;
  }

  if (state.lastPinch) state.rotatePoint = null;
  state.lastPinch = false;
  if (label === 'Pointing_Up') {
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
    $('#gestureText').textContent = state.hoveredId ? 'Part held · pinch to open details' : candidate ? 'Hold your point on a part' : 'Point at a part, then pinch to inspect';
    return;
  }
  state.hoveredId = null;
  state.hoverCandidate = null;
  handCursor.classList.remove('visible', 'pinch');
  if (engineMotion && throttle) $('#gestureText').textContent = 'Left pinch · throttle up';
  else if (hands.length > 1) $('#gestureText').textContent = 'Pinch with both hands to move and scale';
  else $('#gestureText').textContent = 'Pinch to rotate · point at a part to inspect';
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
}

function toggleSound() {
  if (importedFile && !objectAudio) {
    $('#soundFileInput').click();
    return;
  }
  soundEnabled = !soundEnabled;
  if (soundEnabled && !importedFile) createEngineSound();
  if (soundEnabled && !importedFile && !audioContext) {
    soundEnabled = false;
    showToast('Audio playback is not available in this browser.', true);
  } else showToast(soundEnabled ? 'Model sound enabled' : 'Model sound muted');
  syncObjectSound();
}

$('#gestureButton').addEventListener('click', async () => {
  if (handTracking) { stopHandTracking(true); return; }
  try { await startHandTracking(); }
  catch (error) { setGestureMode(false); showToast(error.message || 'Camera access failed.', true); $('#gestureButton').disabled = false; }
});
$('#exitGestureButton').addEventListener('click', () => stopHandTracking(true));
$('#recenterButton').addEventListener('click', recenterView);
$('#explodeButton').addEventListener('click', () => setExploded(!exploded));
$('#hologramButton').addEventListener('click', () => setHologram());
$('#motionButton').addEventListener('click', () => setMotion(!engineMotion));
$('#xrayButton').addEventListener('click', () => setXray());
$('#soundButton').addEventListener('click', toggleSound);
$('#soundFileInput').addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (objectAudio) objectAudio.pause();
  if (objectAudioUrl) URL.revokeObjectURL(objectAudioUrl);
  objectAudioUrl = URL.createObjectURL(file);
  objectAudio = new Audio(objectAudioUrl);
  objectAudio.loop = true;
  objectAudio.preload = 'auto';
  soundEnabled = true;
  syncObjectSound();
  showToast('Sound attached · plays while the model runs');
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
$('#createWorkspaceButton').addEventListener('click', createWorkspace);
$('#analyzeReferencesButton').addEventListener('click', analyzeReferenceImages);
$('#referenceFilesInput').addEventListener('change', (event) => {
  referenceFiles = [...(event.target.files || [])];
  $('#referenceFileLabel').textContent = referenceFiles.length
    ? referenceFiles.length + ' image' + (referenceFiles.length === 1 ? '' : 's') + ' selected'
    : 'Add reference images';
  if (referenceFiles.length) $('#referenceStatus').textContent = 'Selected locally · choose Analyze to send these images to Gemini.';
});
$('#resetButton').addEventListener('click', () => {
  if (projectAwaitingModel) { returnToDemo(); return; }
  closePartView();
  if (importedFile) {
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
  hologramEnabled = false;
  hologramMix = 0;
  xrayEnabled = false;
  setMotion(false);
  $('#explodeButton').classList.remove('active');
  $('#explodeButton span').textContent = 'Explode';
  $('#hologramButton').classList.remove('active');
  $('#hologramButton span').textContent = 'Hologram';
  $('#xrayButton').classList.remove('active');
  selectedId = 'full-engine';
  updateSelection();
  focusModel();
  syncSoundButton();
  updateStatus('Model ready', 'View reset');
});
$('#importModelButton').addEventListener('click', () => $('#modelFileInput').click());
$('#modelFileInput').addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  if (file) importModel(file);
  event.target.value = '';
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('#projectOverlay').classList.contains('hidden')) { closeProjectDialog(); return; }
  if (event.key === 'Escape' && partDetailMode) { closePartView(); return; }
  if (event.key === 'Escape' && !$('#howPanel').classList.contains('hidden')) { showHowPanel(false); return; }
  if (!$('#projectOverlay').classList.contains('hidden')) return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLButtonElement) return;
  if (event.key.toLowerCase() === 'g') $('#gestureButton').click();
  if (event.key.toLowerCase() === 'e') setExploded(!exploded);
  if (event.key.toLowerCase() === 'm') setXray();
  if (event.key === 'Escape') {
    if (handTracking) stopHandTracking(true);
  }
  if (event.key === 'Enter' && !event.repeat) setMotion(!engineMotion);
  if (event.code === 'Space') { event.preventDefault(); setMotion(!engineMotion); }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (handTracking) stopHandTracking(false);
  if (engineMotion) setMotion(false);
  if (window.speechSynthesis) window.speechSynthesis.cancel();
});

buildV8();
syncSoundButton();
focusModel();
updateStatus('Model ready', 'Ready to explore');
