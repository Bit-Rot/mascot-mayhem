import * as THREE from 'three';

export type Room = 'office' | 'bridge' | 'landing' | 'receiving' | 'returns';
type Point = [number, number, number];
type View = { scene: THREE.Scene; eye: Point; target: Point };

const concrete = new THREE.MeshStandardMaterial({ color: 0x777b66, roughness: 0.91 });
const plaster = new THREE.MeshStandardMaterial({ color: 0xaaa48d, roughness: 0.92 });
const trim = new THREE.MeshStandardMaterial({ color: 0x343830, roughness: 0.85 });
const ceiling = new THREE.MeshStandardMaterial({ color: 0x6f715d, roughness: 0.95 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x494d43, roughness: 0.61, metalness: 0.36 });
const sage = new THREE.MeshStandardMaterial({ color: 0x587064, roughness: 0.78 });
const cream = new THREE.MeshStandardMaterial({ color: 0xaaa085, roughness: 0.68 });
const black = new THREE.MeshStandardMaterial({ color: 0x171b17, roughness: 0.84 });
const brass = new THREE.MeshStandardMaterial({ color: 0xc3ad7b, roughness: 0.38, metalness: 0.48 });
const cardboard = new THREE.MeshStandardMaterial({ color: 0x9b6a43, roughness: 1 });
const orange = new THREE.MeshStandardMaterial({ color: 0xa54b31, roughness: 0.83 });
const fluorescent = new THREE.MeshBasicMaterial({ color: 0xe3edbf });
const windowGlass = new THREE.MeshBasicMaterial({
  color: 0x718e87, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false,
});

function box(parent: THREE.Object3D, material: THREE.Material, size: Point, at: Point): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

function texture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) paint(context);
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  result.anisotropy = 4;
  return result;
}

function floor(parent: THREE.Object3D, width: number, depth: number, at: Point, dark = false): void {
  const map = texture(256, 256, (context) => {
    context.fillStyle = dark ? '#222a28' : '#4a4b3d';
    context.fillRect(0, 0, 256, 256);

    for (let index = 0; index < 4; index++) {
      const x = (index % 2) * 128;
      const y = Math.floor(index / 2) * 128;
      context.fillStyle = (index === 0 || index === 3)
        ? (dark ? '#505953' : '#8c8b70')
        : (dark ? '#3b4742' : '#6b6d56');
      context.fillRect(x + 2, y + 2, 124, 124);
    }

    let seed = 7391;
    for (let index = 0; index < 3500; index++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = seed & 255;
      const y = (seed >>> 13) & 255;
      context.fillStyle = index % 2 ? 'rgba(31,30,20,0.13)' : 'rgba(221,208,175,0.12)';
      context.fillRect(x, y, (seed >>> 29) + 1, 1);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width / 1.22, depth / 1.22);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ map, roughness: 0.83 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(...at);
  parent.add(mesh);
}

function sign(
  parent: THREE.Object3D, lines: string[], size: [number, number], at: Point,
  options: { paper?: string; ink?: string; angle?: number; font?: number; align?: CanvasTextAlign } = {},
): void {
  const width = 768;
  const height = Math.round(width * size[1] / size[0]);
  const map = texture(width, height, (context) => {
    context.fillStyle = options.paper ?? '#b4ad8f';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = options.ink ?? '#2c342c';
    context.lineWidth = 3;
    context.strokeRect(11, 11, width - 22, height - 22);
    context.fillStyle = context.strokeStyle;
    context.textBaseline = 'middle';
    context.textAlign = options.align ?? 'center';
    context.font = `bold ${options.font ?? Math.min(86, Math.floor(height / (lines.length + 1)))}px monospace`;
    lines.forEach((line, index) => {
      const x = options.align === 'left' ? 35 : width / 2;
      context.fillText(line, x, height / 2 + (index - (lines.length - 1) / 2) * height / (lines.length + 1), width - 58);
    });
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshStandardMaterial({ map, roughness: 0.87 }));
  mesh.position.set(...at);
  mesh.rotation.y = options.angle ?? 0;
  parent.add(mesh);
}

function fixture(parent: THREE.Object3D, at: Point, length: number, angle = 0, power = 24): void {
  const assembly = new THREE.Group();
  assembly.position.set(...at);
  assembly.rotation.y = angle;
  parent.add(assembly);
  box(assembly, darkMetal, [length + 0.16, 0.12, 0.36], [0, 0, 0]);
  box(assembly, fluorescent, [length, 0.045, 0.21], [0, -0.068, 0]);
  const lamp = new THREE.PointLight(0xe4edc7, power, 12, 2);
  lamp.position.y = -0.29;
  assembly.add(lamp);
}

function lighting(scene: THREE.Scene, fog = 0x242b26, intensity = 1.65): void {
  scene.background = new THREE.Color(fog);
  scene.fog = new THREE.FogExp2(fog, 0.042);
  scene.add(new THREE.HemisphereLight(0xd7dfbc, 0x68654c, intensity));
}

function roomShell(scene: THREE.Scene, width: number, depth: number, height: number): void {
  floor(scene, width, depth, [0, 0, 0]);
  box(scene, plaster, [width, height, 0.19], [0, height / 2, -depth / 2]);
  box(scene, concrete, [0.19, height, depth], [-width / 2, height / 2, 0]);
  box(scene, concrete, [0.19, height, depth], [width / 2, height / 2, 0]);
  box(scene, ceiling, [width, 0.17, depth], [0, height, 0]);
  box(scene, sage, [width, 0.76, 0.028], [0, 0.46, -depth / 2 + 0.105]);
  box(scene, trim, [width, 0.09, 0.046], [0, 0.045, -depth / 2 + 0.118]);
  box(scene, trim, [width, 0.045, 0.03], [0, 0.85, -depth / 2 + 0.123]);
  for (const edge of [-1, 1]) {
    box(scene, sage, [0.028, 0.76, depth], [edge * (width / 2 - 0.106), 0.46, 0]);
    box(scene, trim, [0.04, 0.09, depth], [edge * (width / 2 - 0.12), 0.045, 0]);
    box(scene, trim, [0.03, 0.045, depth], [edge * (width / 2 - 0.123), 0.85, 0]);
  }
  for (let z = -depth / 2 + 0.6; z < depth / 2; z += 0.9) {
    box(scene, trim, [width, 0.008, 0.009], [0, height - 0.1, z]);
  }
  for (let x = -width / 2 + 0.6; x < width / 2; x += 1.2) {
    box(scene, trim, [0.009, 0.008, depth], [x, height - 0.1, 0]);
  }
}

function contact(parent: THREE.Object3D, width: number, depth: number, at: Point): void {
  const map = texture(128, 128, (context) => {
    const gradient = context.createRadialGradient(64, 64, 12, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(14,15,13,0.68)');
    gradient.addColorStop(1, 'rgba(14,15,13,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(...at);
  parent.add(mesh);
}

function door(scene: THREE.Scene, x: number, z: number, doorMaterial = sage): void {
  box(scene, trim, [1.6, 2.56, 0.13], [x, 1.28, z]);
  box(scene, doorMaterial, [1.38, 2.39, 0.085], [x, 1.205, z + 0.072]);
  box(scene, darkMetal, [1.22, 0.16, 0.014], [x, 0.17, z + 0.125]);
  box(scene, darkMetal, [0.12, 0.31, 0.035], [x + 0.48, 1.03, z + 0.137]);
  box(scene, brass, [0.21, 0.045, 0.095], [x + 0.415, 1.07, z + 0.18]);
  box(scene, black, [0.34, 0.55, 0.027], [x - 0.02, 1.74, z + 0.123]);
  box(scene, darkMetal, [0.26, 0.47, 0.026], [x - 0.02, 1.74, z + 0.133]);
  for (let index = 0; index < 5; index++) {
    box(scene, trim, [0.25, 0.012, 0.025], [x - 0.02, 1.58 + index * 0.079, z + 0.151]);
  }
}

function terminal(scene: THREE.Object3D, x: number, z: number): void {
  const desk = new THREE.Group();
  desk.position.set(x, 0, z);
  scene.add(desk);
  contact(desk, 2.9, 1.5, [0, 0.008, 0.12]);
  box(desk, darkMetal, [2.06, 0.085, 1.04], [0, 0.83, 0]);
  box(desk, cream, [2.14, 0.075, 1.1], [0, 0.899, 0]);
  for (const leg of [-0.93, 0.93]) {
    box(desk, darkMetal, [0.073, 0.79, 0.073], [leg, 0.4, 0.43]);
    box(desk, darkMetal, [0.073, 0.79, 0.073], [leg, 0.4, -0.43]);
  }
  box(desk, cream, [0.68, 0.085, 0.53], [0, 0.98, -0.19]);
  box(desk, cream, [0.85, 0.65, 0.67], [0, 1.368, -0.24]);
  box(desk, black, [0.73, 0.49, 0.043], [0, 1.395, 0.112]);
  const map = texture(448, 320, (context) => {
    const screen = context.createRadialGradient(230, 155, 10, 227, 155, 273);
    screen.addColorStop(0, '#395439');
    screen.addColorStop(1, '#101b13');
    context.fillStyle = screen;
    context.fillRect(0, 0, 448, 320);
    context.fillStyle = '#b6df89';
    context.font = 'bold 26px monospace';
    context.fillText('PENNY PROMISE CO.', 28, 55);
    context.font = '18px monospace';
    context.fillText('EMPLOYEE TERMINAL', 28, 97);
    context.fillText('DRAFT: UNSENT', 28, 165);
    context.fillText('> _', 28, 220);
    context.fillStyle = 'rgba(8,18,11,0.29)';
    for (let y = 0; y < 320; y += 6) context.fillRect(0, y, 448, 2);
  });
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.407), new THREE.MeshBasicMaterial({ map }));
  monitor.position.set(0, 1.397, 0.138);
  desk.add(monitor);
  box(desk, fluorescent, [0.022, 0.012, 0.007], [0.34, 1.12, 0.111]);
  box(desk, cream, [0.66, 0.043, 0.215], [0.015, 0.963, 0.341]);
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 13; column++) {
      box(desk, darkMetal, [0.036, 0.009, 0.027], [-0.263 + column * 0.046, 0.989, 0.265 + row * 0.042]);
    }
  }
  const glow = new THREE.PointLight(0xa2c978, 1.4, 2, 2);
  glow.position.set(0, 1.41, 0.29);
  desk.add(glow);
}

function office(): View {
  const scene = new THREE.Scene();
  lighting(scene);
  roomShell(scene, 7.9, 7.9, 3.24);
  fixture(scene, [-0.82, 3.07, -2.26], 2.45, 0, 34);
  fixture(scene, [0.95, 3.07, 0.85], 1.84, 0, 15);
  terminal(scene, -1.44, -2.64);
  door(scene, 1.56, -3.83);
  sign(scene, ['EXIT  /  EGRESS'], [1.26, 0.26], [1.56, 2.79, -3.84], { paper: '#485743', ink: '#d7dfbb' });
  sign(scene, ['PENNY PROMISE CO.', 'TEMP WORKSTATION A–01'], [2.13, 0.53], [-1.44, 2.23, -3.84], { font: 53 });
  box(scene, trim, [0.075, 2.94, 0.045], [-3.25, 1.5, -3.82]);
  box(scene, darkMetal, [0.17, 0.28, 0.11], [2.48, 1.21, -3.77]);
  return { scene, eye: [0, 1.67, 0.98], target: [-0.06, 1.58, -3.8] };
}

function bridge(): View {
  const scene = new THREE.Scene();
  lighting(scene, 0x182930, 1.32);
  floor(scene, 3.5, 11.8, [0, 0, -2.9], true);
  box(scene, ceiling, [3.5, 0.15, 11.8], [0, 3.06, -2.9]);
  box(scene, plaster, [0.14, 3.0, 11.8], [1.75, 1.5, -2.9]);
  box(scene, sage, [0.04, 0.78, 11.8], [1.66, 0.43, -2.9]);
  box(scene, darkMetal, [0.14, 0.63, 11.8], [-1.75, 0.315, -2.9]);
  box(scene, darkMetal, [0.12, 0.09, 11.8], [-1.75, 1.18, -2.9]);
  box(scene, windowGlass, [0.026, 2.39, 11.6], [-1.76, 1.82, -2.9]);
  for (let z = -8.75; z < 3; z += 2.85) {
    box(scene, darkMetal, [0.14, 3.0, 0.12], [-1.75, 1.5, z]);
  }
  box(scene, plaster, [3.5, 3.0, 0.18], [0, 1.5, -8.8]);
  door(scene, 0.32, -8.68, darkMetal);
  sign(scene, ['STAIRS'], [0.95, 0.25], [0.32, 2.73, -8.69], { paper: '#3f5551', ink: '#ebecce' });
  fixture(scene, [0.58, 2.92, -1.4], 1.57, Math.PI / 2, 18);
  fixture(scene, [0.58, 2.92, -6.1], 1.57, Math.PI / 2, 19);
  box(scene, darkMetal, [3.5, 0.47, 5.0], [-8.1, -0.13, -6.2]);
  box(scene, sage, [3.48, 0.15, 5], [-8.1, 3.02, -6.2]);
  box(scene, plaster, [0.13, 3.0, 5], [-9.8, 1.5, -6.2]);
  box(scene, plaster, [3.45, 3.0, 0.13], [-8.1, 1.5, -8.65]);
  box(scene, darkMetal, [3.45, 3.0, 0.13], [-8.1, 1.5, -3.72]);
  box(scene, darkMetal, [0.12, 0.76, 5], [-6.39, 0.38, -6.2]);
  box(scene, windowGlass, [0.02, 2.17, 4.94], [-6.38, 1.86, -6.2]);
  const distantDesk = new THREE.Group();
  distantDesk.rotation.y = Math.PI / 2;
  scene.add(distantDesk);
  terminal(distantDesk, 6.26, -8.17);
  fixture(scene, [-8.12, 2.85, -6.2], 2.63, Math.PI / 2, 35);
  sign(scene, ['A–01'], [1.2, 0.46], [-6.3, 2.35, -4.95], { angle: Math.PI / 2, paper: '#c0bc94' });
  for (const z of [-4.1, -8.45]) {
    box(scene, trim, [0.24, 12, 0.27], [-7.65, -6, z]);
  }
  return { scene, eye: [0.42, 1.64, 1.32], target: [-2.0, 1.45, -5.7] };
}

function landing(): View {
  const scene = new THREE.Scene();
  lighting(scene, 0x202923, 1.35);
  floor(scene, 3.8, 3.3, [0, 0, -5.55], true);
  for (let index = 0; index < 8; index++) {
    const top = (8 - index) * 0.21;
    const z = -0.9 - index * 0.41;
    box(scene, concrete, [3.24, top, 0.42], [0, top / 2, z]);
    box(scene, brass, [3.21, 0.014, 0.036], [0, top + 0.01, z - 0.186]);
  }
  for (const x of [-1.91, 1.91]) {
    box(scene, concrete, [0.2, 4.35, 9.45], [x, 1.76, -2.7]);
    const rail = box(scene, darkMetal, [0.067, 0.075, 4.1], [x * 0.85, 1.86, -2.45]);
    rail.rotation.x = 0.48;
  }
  box(scene, ceiling, [3.76, 0.18, 9.45], [0, 3.96, -2.7]);
  box(scene, plaster, [3.76, 3.93, 0.18], [0, 1.96, -7.17]);
  door(scene, 0, -7.04);
  sign(scene, ['RECEIVING'], [1.57, 0.32], [0, 2.83, -7.04], { paper: '#504c2e', ink: '#ebda9a' });
  fixture(scene, [0, 3.77, -5.75], 1.8, 0, 31);
  fixture(scene, [0, 3.77, -1.22], 1.27, 0, 16);
  return { scene, eye: [0, 3.08, 0.95], target: [0, 0.99, -6.1] };
}

function receiving(): View {
  const scene = new THREE.Scene();
  lighting(scene, 0x212922, 1.38);
  roomShell(scene, 7.5, 7.4, 3.32);
  fixture(scene, [0, 3.16, -1.39], 2.74, 0, 31);
  door(scene, -1.61, -3.56);
  sign(scene, ['EXIT  /  EGRESS'], [1.28, 0.24], [-1.61, 2.77, -3.57], { paper: '#43523d', ink: '#dedeb8' });
  box(scene, trim, [2.38, 2.35, 0.14], [1.38, 1.175, -3.55]);
  box(scene, darkMetal, [2.12, 2.13, 0.14], [1.38, 1.12, -3.44]);
  for (let index = 0; index < 11; index++) {
    box(scene, trim, [2.1, 0.027, 0.05], [1.38, 0.19 + 0.182 * index, -3.341]);
  }
  sign(scene, ['RETURNS', 'AUTHORIZED PERSONNEL'], [1.65, 0.46], [1.38, 2.68, -3.565], { paper: '#b9a374', font: 59 });
  box(scene, black, [0.48, 0.54, 0.11], [2.82, 1.3, -3.53]);
  box(scene, brass, [0.32, 0.044, 0.02], [2.82, 1.47, -3.46]);
  for (let index = 0; index < 6; index++) {
    box(scene, cream, [0.067, 0.065, 0.02], [2.7 + index % 3 * 0.12, 1.19 + Math.floor(index / 3) * 0.119, -3.46]);
  }
  box(scene, orange, [0.08, 0.04, 0.024], [2.82, 1.08, -3.457]);
  return { scene, eye: [0.08, 1.65, 0.9], target: [0.03, 1.55, -3.55] };
}

function returnsRoom(): View {
  const scene = new THREE.Scene();
  lighting(scene, 0x282b22, 1.43);
  roomShell(scene, 8.05, 7.6, 3.32);
  fixture(scene, [-1.35, 3.15, -2.35], 2.13, 0, 28);
  fixture(scene, [1.61, 3.15, -1.19], 1.38, Math.PI / 2, 19);
  const x = -1.28;
  box(scene, trim, [3.4, 1.06, 0.9], [x, 0.53, -2.64]);
  box(scene, orange, [3.49, 0.12, 1], [x, 1.105, -2.63]);
  sign(scene, ['RETURN IN ORIGINAL PACKAGING'], [2.73, 0.29], [x, 2.42, -3.69], { paper: '#8b4933', ink: '#efe1b5', font: 49 });
  sign(scene, ['CUSTOMER SERVICE'], [1.7, 0.25], [x, 0.68, -2.179], { paper: '#454d3a', ink: '#e9dfbc' });
  box(scene, cardboard, [0.86, 0.07, 0.68], [x, 1.2, -2.65]);
  box(scene, cardboard, [0.86, 0.65, 0.066], [x, 1.52, -2.96]);
  box(scene, cardboard, [0.08, 0.62, 0.68], [x - 0.39, 1.51, -2.65]);
  box(scene, cardboard, [0.08, 0.62, 0.68], [x + 0.39, 1.51, -2.65]);
  box(scene, orange, [0.86, 0.17, 0.052], [x, 1.26, -2.307]);
  sign(scene, ['PENNY PROMISE'], [0.73, 0.13], [x, 1.26, -2.278], { paper: '#a55436', ink: '#f1dfb2', font: 50 });
  box(scene, cardboard, [0.67, 0.48, 0.59], [-2.39, 1.4, -2.77]);
  box(scene, cream, [0.1, 0.485, 0.595], [-2.39, 1.4, -2.77]);
  box(scene, cardboard, [0.67, 0.306, 0.55], [-2.36, 1.79, -2.78]);
  const cabinetX = 1.54;
  box(scene, darkMetal, [1.48, 2.13, 0.72], [cabinetX, 1.065, -3.31]);
  for (const [index, label] of ['PRODUCT DEFECT', 'CUSTOMER INJURY', 'EMPLOYEE INJURY'].entries()) {
    const y = 1.77 - index * 0.61;
    box(scene, sage, [1.37, 0.56, 0.065], [cabinetX, y, -2.931]);
    box(scene, black, [0.24, 0.079, 0.046], [cabinetX, y - 0.09, -2.878]);
    sign(scene, [label], [0.8, 0.13], [cabinetX, y + 0.084, -2.89], { font: 58 });
  }
  door(scene, 3.05, -3.68, darkMetal);
  sign(scene, ['OFFICE'], [0.91, 0.25], [3.05, 2.78, -3.69], { paper: '#4a594b', ink: '#e6e6c3' });
  return { scene, eye: [0.1, 1.67, 1.36], target: [0.03, 1.57, -3.4] };
}

const buildView: Record<Room, () => View> = { office, bridge, landing, receiving, returns: returnsRoom };

export class World {
  private renderer: THREE.WebGLRenderer | undefined;
  private readonly camera = new THREE.PerspectiveCamera(49, 1, 0.05, 74);
  private readonly views = new Map<Room, View>();
  private view: View | undefined;
  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement) {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      this.renderer = renderer;
    } catch {
      canvas.hidden = true;
    }
  }

  resize(width: number, height: number): void {
    this.width = Math.max(Math.floor(width), 1);
    this.height = Math.max(Math.floor(height), 1);
    this.camera.aspect = this.width / this.height;
    const horizontalFit = 2 * Math.atan(Math.tan(39 * Math.PI / 180) / this.camera.aspect) * 180 / Math.PI;
    this.camera.fov = Math.max(40, horizontalFit);
    this.camera.updateProjectionMatrix();
    this.renderer?.setSize(this.width, this.height, false);
    this.draw();
  }

  show(room: Room): void {
    if (!this.renderer) return;
    let view = this.views.get(room);
    if (!view) {
      view = buildView[room]();
      this.views.set(room, view);
    }
    this.view = view;
    this.camera.position.set(...view.eye);
    this.camera.lookAt(...view.target);
    this.camera.updateMatrixWorld();
    this.draw();
  }

  get available(): boolean {
    return this.renderer !== undefined;
  }

  project(point: Point): { x: number; y: number } {
    const projected = new THREE.Vector3(...point).project(this.camera);
    return { x: (projected.x + 1) * this.width / 2, y: (1 - projected.y) * this.height / 2 };
  }

  private draw(): void {
    if (this.view) this.renderer?.render(this.view.scene, this.camera);
  }
}
