import {
  AmbientLight,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  OrthographicCamera,
  PMREMGenerator,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  TorusGeometry,
  WebGLRenderer,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Todo se modela con tamaño 1 y se escala en px: la cámara ortográfica mide en
// píxeles CSS, así la posición del cordón coincide exacto con el clip-path del texto.
export interface PendulumLayout {
  width: number;
  height: number;
  pivotX: number;
  cordLength: number;
  tileSize: number;
}

export interface PendulumSceneColors {
  tile: string;
  cord: string;
}

export interface PendulumScene {
  resize: (layout: PendulumLayout) => void;
  setColors: (colors: PendulumSceneColors) => void;
  setLogo: (url: string) => void;
  // `twist` gira la ficha sobre su eje vertical según la velocidad: deja ver el canto 3D.
  render: (angle: number, twist: number) => void;
  dispose: () => void;
}

const TILE_DEPTH = 0.16;
const TILE_RADIUS = 0.14;
const TILE_SEGMENTS = 5;
const LOGO_INSET = 0.74;
const LOGO_OFFSET = 0.002;
const RING_RADIUS = 0.07;
const RING_TUBE = 0.018;
const CORD_RADIUS_PX = 1.2;
const MAX_PIXEL_RATIO = 2;
const ENVIRONMENT_INTENSITY = 0.6;
const ENVIRONMENT_TILT_X = 0.5;
// Leve inclinación fija: con cámara ortográfica, sin ella la ficha se vería plana.
const RESTING_TILT_X = -0.12;

// Sin iluminación: el reflejo del clearcoat lavaba los colores de la marca (un
// logo negro se veía gris). El brillo glossy lo aporta el cuerpo de la ficha.
function createLogoMaterial(): MeshBasicMaterial {
  return new MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false });
}

// Mantiene la proporción del logo dentro de la cara cuadrada de la ficha.
function fitLogo(mesh: Mesh, texture: Texture): void {
  const image = texture.image as { width: number; height: number } | undefined;
  if (!image?.width || !image.height) return;
  const ratio = image.width / image.height;
  mesh.scale.set(ratio >= 1 ? LOGO_INSET : LOGO_INSET * ratio, ratio >= 1 ? LOGO_INSET / ratio : LOGO_INSET, 1);
}

function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer {
  // Si el contexto WebGL no se puede crear, Three tira: quien llama muestra el fallback.
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.outputColorSpace = SRGBColorSpace;
  // Neutral respeta los colores de marca (ACES los desatura y lava el logo).
  renderer.toneMapping = NeutralToneMapping;
  return renderer;
}

// Devuelve cómo liberar el environment map.
function lightScene(scene: Scene, renderer: WebGLRenderer): () => void {
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = environment;
  // Con cámara ortográfica toda la cara frontal refleja el mismo punto del
  // entorno; sin girarlo, ese punto es una lámpara y una ficha negra se veía gris.
  scene.environmentIntensity = ENVIRONMENT_INTENSITY;
  scene.environmentRotation.set(ENVIRONMENT_TILT_X, Math.PI, 0);

  scene.add(new AmbientLight(0xffffff, 0.55));
  const sun = new DirectionalLight(0xffffff, 1.6);
  // Luz rasante desde arriba a la izquierda: el reflejo cae en biseles y bordes
  // (el look glossy) y no lava la cara plana, que mira de frente a la cámara.
  sun.position.set(-500, 800, 250);
  scene.add(sun);

  return () => {
    environment.dispose();
    pmrem.dispose();
  };
}

interface PendulumRig {
  pivot: Group;
  tile: Group;
  cord: Mesh;
  logo: Mesh;
  tileMaterial: MeshPhysicalMaterial;
  cordMaterial: MeshStandardMaterial;
  logoMaterial: MeshBasicMaterial;
  dispose: () => void;
}

// Pivote → cordón + ficha (cuerpo redondeado, argolla y cara con el logo).
function buildRig(): PendulumRig {
  const pivot = new Group();
  const tile = new Group();
  pivot.add(tile);

  const cordGeometry = new CylinderGeometry(1, 1, 1, 8);
  const cordMaterial = new MeshStandardMaterial({ roughness: 0.6 });
  const cord = new Mesh(cordGeometry, cordMaterial);
  pivot.add(cord);

  const tileGeometry = new RoundedBoxGeometry(1, 1, TILE_DEPTH, TILE_SEGMENTS, TILE_RADIUS);
  const tileMaterial = new MeshPhysicalMaterial({ roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 });
  tile.add(new Mesh(tileGeometry, tileMaterial));

  const ringGeometry = new TorusGeometry(RING_RADIUS, RING_TUBE, 12, 32);
  const ring = new Mesh(ringGeometry, cordMaterial);
  ring.position.y = 0.5 + RING_RADIUS * 0.6;
  tile.add(ring);

  const logoGeometry = new PlaneGeometry(1, 1);
  const logoMaterial = createLogoMaterial();
  const logo = new Mesh(logoGeometry, logoMaterial);
  logo.position.z = TILE_DEPTH / 2 + LOGO_OFFSET;
  tile.add(logo);

  const dispose = () => {
    [cordGeometry, tileGeometry, ringGeometry, logoGeometry].forEach((geometry) => geometry.dispose());
    [cordMaterial, tileMaterial, logoMaterial].forEach((material) => material.dispose());
  };
  return { pivot, tile, cord, logo, tileMaterial, cordMaterial, logoMaterial, dispose };
}

// Carga el logo como textura. Solo vale la última pedida: si el admin cambia
// el logo dos veces seguidas, la primera respuesta tardía se descarta.
function createLogoLoader(rig: PendulumRig, renderer: WebGLRenderer) {
  const loader = new TextureLoader();
  loader.setCrossOrigin('anonymous');
  let current: Texture | null = null;
  let latestRequest = 0;
  let disposed = false;

  const apply = (texture: Texture) => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    current?.dispose();
    current = texture;
    rig.logoMaterial.map = texture;
    rig.logoMaterial.opacity = 1;
    rig.logoMaterial.needsUpdate = true;
    fitLogo(rig.logo, texture);
  };

  const load = (url: string) => {
    latestRequest += 1;
    const request = latestRequest;
    const isStale = () => disposed || request !== latestRequest;
    loader.load(
      url,
      (texture) => (isStale() ? texture.dispose() : apply(texture)),
      undefined,
      // Un logo que no carga deja la ficha lisa: no rompe el slide.
      () => {
        if (!isStale()) rig.logoMaterial.opacity = 0;
      },
    );
  };

  const dispose = () => {
    disposed = true;
    current?.dispose();
  };
  return { load, dispose };
}

export function createPendulumScene(canvas: HTMLCanvasElement): PendulumScene {
  const renderer = createRenderer(canvas);
  const scene = new Scene();
  const disposeLighting = lightScene(scene, renderer);
  const camera = new OrthographicCamera(0, 1, 0, -1, -1000, 1000);
  const rig = buildRig();
  scene.add(rig.pivot);
  const logoLoader = createLogoLoader(rig, renderer);

  const resize = ({ width, height, pivotX, cordLength, tileSize }: PendulumLayout) => {
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();

    rig.pivot.position.set(pivotX, 0, 0);
    rig.tile.scale.setScalar(tileSize);
    rig.tile.position.set(0, -cordLength, 0);
    // El cordón termina en la argolla, no en el centro de la ficha.
    const ringOffset = tileSize * (0.5 + RING_RADIUS * 1.2);
    const visibleCord = Math.max(0, cordLength - ringOffset);
    rig.cord.scale.set(CORD_RADIUS_PX, visibleCord, CORD_RADIUS_PX);
    rig.cord.position.set(0, -visibleCord / 2, 0);
  };

  const setColors = ({ tile: tileColor, cord: cordColor }: PendulumSceneColors) => {
    rig.tileMaterial.color.set(tileColor);
    rig.cordMaterial.color.set(cordColor);
  };

  const render = (angle: number, twist: number) => {
    rig.pivot.rotation.z = angle;
    rig.tile.rotation.set(RESTING_TILT_X, twist, 0);
    renderer.render(scene, camera);
  };

  const dispose = () => {
    logoLoader.dispose();
    rig.dispose();
    disposeLighting();
    renderer.dispose();
    // Los navegadores limitan los contextos WebGL vivos: se libera ya, sin esperar al GC.
    renderer.forceContextLoss();
  };

  return { resize, setColors, setLogo: logoLoader.load, render, dispose };
}
