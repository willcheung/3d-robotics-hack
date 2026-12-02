import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// Model dimensions are drawing units. Switch levels and lamp outputs come from the board replay.
export function circuitScene(root: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const world = new THREE.Scene();
  world.background = new THREE.Color('#1d393c');
  const camera = new THREE.OrthographicCamera(-5, 5, 3, -3, .1, 50);
  camera.position.set(.95, 8.1, 8.5);
  camera.lookAt(0, .2, 0);
  world.add(new THREE.HemisphereLight('#f2fff8', '#54706a', 1.75));
  const sun = new THREE.DirectionalLight('#fff0d0', 2.3);
  sun.position.set(-4, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 4, bottom: -4});
  sun.shadow.bias = -.0006;
  world.add(sun);
  const material = (color: string, metalness = 0) => new THREE.MeshStandardMaterial({color, metalness, roughness: .57});
  const board = material('#127a73'), dark = material('#1c292e'), silver = material('#b1bab8', .55);
  const ground = material('#d6dfc8'), blue = material('#4baaff'), red = material('#ed735a'), gold = material('#c9a469', .25);
  function mesh(geometry: THREE.BufferGeometry, surface: THREE.Material, x: number, y: number, z: number) {
    const part = new THREE.Mesh(geometry, surface);
    part.position.set(x, y, z);
    part.receiveShadow = true; part.castShadow = !surface.transparent;
    world.add(part);
    return part;
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, surface: THREE.Material) {
    return mesh(new THREE.BoxGeometry(w, h, d), surface, x, y, z);
  }
  function cylinder(x: number, y: number, z: number, radius: number, height: number, surface: THREE.Material) {
    return mesh(new THREE.CylinderGeometry(radius, radius, height, 28), surface, x, y, z);
  }
  type Point = [number, number, number];
  function wire(points: Point[], color: THREE.Material, radius = .029) {
    for (let i = 1; i < points.length; i++) {
      const start = new THREE.Vector3(...points[i - 1]), end = new THREE.Vector3(...points[i]);
      const direction = end.clone().sub(start), center = start.addScaledVector(direction, .5);
      const segment = cylinder(center.x, center.y, center.z, radius, direction.length(), color);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      if (i < points.length - 1) mesh(new THREE.SphereGeometry(radius, 10, 8), color, ...points[i]);
    }
  }
  function lettering(label: string, x: number, y: number, z: number, height: number, color = '#f2f1d8') {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
    ctx.font = 'bold 64px monospace';
    canvas.width = Math.ceil(ctx.measureText(label).width) + 10;
    canvas.height = 84;
    ctx.font = 'bold 64px monospace';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, 44);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const ink = new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false});
    mesh(new THREE.PlaneGeometry(height * canvas.width / 84, height), ink, x, y, z).rotation.x = -Math.PI / 2;
  }
  const floor = box(0, -.13, 0, 26, .08, 20, material('#1a3639'));
  const grid = new THREE.GridHelper(26, 52, '#355658', '#29484a');
  grid.position.y = floor.position.y + .045;
  world.add(grid);

  box(-2, .12, .12, 4.1, .21, 2.8, board);
  box(2.37, .09, .18, 3.15, .16, 2.72, material('#38635d'));
  for (const x of [-3.86, -.16, 1, 3.74]) {
    for (const z of [-1.03, 1.34]) {
      cylinder(x, .235, z, .09, .026, gold);
      cylinder(x, .254, z, .047, .017, dark);
    }
  }
  box(-3.91, .4, -.39, .68, .37, .62, silver);
  box(-4.25, .41, -.39, .02, .22, .43, dark);
  box(-3.82, .37, .91, .72, .4, .45, dark);
  for (const x of [-3.27, -2.99]) cylinder(x, .39, .64, .11, .3, silver);
  box(-1.48, .32, .63, 1.67, .18, .43, dark);
  for (let i = 0; i < 14; i++) {
    for (const z of [.37, .89]) box(-2.24 + i * .116, .27, z, .058, .07, .16, silver);
  }
  lettering('ATmega328P', -1.49, .415, .63, .17);
  lettering('UNO R3', -1.86, .24, -.28, .47);
  const pin = (i: number) => -3.5 + i * .187 + (i > 9 ? .12 : 0);
  function header(first: number, count: number, z: number) {
    box((pin(first) + pin(first + count - 1)) / 2, .32, z, count * .187, .18, .19, dark);
    for (let i = first; i < first + count; i++) {
      box(pin(i), .416, z, .093, .01, .094, silver);
      box(pin(i), .424, z, .058, .01, .06, dark);
    }
  }
  header(0, 10, -.96); header(10, 8, -.96);
  header(3, 8, 1.28); header(12, 6, 1.28);
  lettering('GND', pin(3), .24, -.72, .16);
  lettering('9 8', pin(8) + .08, .24, -.72, .16);
  lettering('4  2', pin(14), .24, -.72, .16);
  lettering('5V', pin(7), .24, 1.05, .14);

  // The input module distributes supply and ground to both momentary switches.
  wire([[pin(7), .44, 1.28], [pin(7), .48, 1.73], [1.19, .35, 1.73], [1.19, .18, 1.17]], gold);
  cylinder(1.19, .205, 1.17, .07, .055, gold);
  lettering('5V', 1.17, .18, .98, .13);
  const groundZ = -1.82;
  wire([[pin(3), .44, -.96], [pin(3), .52, groundZ], [3.65, .52, groundZ]], ground);
  wire([[3.65, .52, groundZ], [3.76, .35, -1.14], [3.76, .18, -.91]], ground);
  cylinder(3.76, .19, -.91, .07, .035, silver);
  const lenses: THREE.MeshStandardMaterial[] = [], caps: THREE.Mesh[] = [];
  const hitPads: HTMLButtonElement[] = [];
  const lensColors = ['#39beff', '#ff6e4d'];
  for (const [i, x] of [1.66, 3.23].entries()) {
    const signal = i === 0 ? blue : red, output = pin(9 - i), input = pin(i === 0 ? 15 : 13);
    const route = i === 0 ? -1.29 : -1.54, ledZ = -.42;
    wire([[output, .43, -.96], [output, .64, route], [x - .43, .64, route], [x - .43, .32, ledZ + .22], [x - .15, .32, ledZ + .22]], signal);
    // Each output has its own series resistor. The other leg joins the ground rail.
    const resistorX = i === 0 ? -.47 : .63;
    cylinder(resistorX, .64, route, .083, .53, gold).rotation.z = Math.PI / 2;
    for (const [offset, band] of [[-.17, '#d76b25'], [-.08, '#d76b25'], [.02, '#68412b'], [.18, '#e5bd68']] as const) {
      cylinder(resistorX + offset, .64, route, .085, .038, material(band)).rotation.z = Math.PI / 2;
    }
    wire([[x + .15, .32, ledZ + .22], [x + .42, .32, ledZ + .22], [x + .42, .52, groundZ]], ground);
    for (const offset of [-.15, .15]) {
      wire([[x + offset, .32, ledZ + .22], [x + offset, .58, ledZ + .22], [x + offset, 1.04, ledZ]], silver, .035);
    }
    const lens = material(lensColors[i]);
    lenses.push(lens);
    cylinder(x, 1.06, ledZ, .239, .08, lens);
    cylinder(x, 1.16, ledZ, .206, .2, lens);
    mesh(new THREE.SphereGeometry(.206, 28, 14, 0, 2 * Math.PI, 0, Math.PI / 2), lens, x, 1.26, ledZ);
    const inputZ = i === 0 ? -.1 : .13;
    wire([[input, .43, -.96], [input, .48, inputZ], [x - .38, .27, inputZ], [x - .38, .22, .59]], signal);
    box(x, .245, .59, .87, .17, .8, dark);
    const cap = cylinder(x, .405, .59, .32, .2, signal);
    caps.push(cap);
    lettering(i === 0 ? 'BLUE' : 'RED', x, .18, 1.2, .25);
    const hit = document.createElement('button');
    hit.type = 'button'; hit.className = 'model-switch'; hit.dataset.switch = String(i + 1);
    hit.setAttribute('aria-label', (i === 0 ? 'Blue' : 'Red') + ' board switch');
    hitPads.push(hit);
  }
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, .2, 0);
  controls.minAzimuthAngle = -.65; controls.maxAzimuthAngle = .65;
  controls.minPolarAngle = .3; controls.maxPolarAngle = 1.1;
  controls.enableZoom = controls.enablePan = false;
  controls.update(); controls.saveState();
  canvas.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') controls.reset();
    else {
      const pose = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      pose.theta += event.key === 'ArrowLeft' ? -.12 : event.key === 'ArrowRight' ? .12 : 0;
      pose.phi += event.key === 'ArrowUp' ? -.12 : event.key === 'ArrowDown' ? .12 : 0;
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(pose));
      controls.update();
    }
  });
  canvas.setAttribute('aria-label', '3D Uno R3 buzzer. D8 and D9 each connect through a resistor and an LED to the shared ground return. Drag or use arrow keys to rotate. Home resets the view.');
  function resize() {
    const width = root.clientWidth, height = root.clientHeight;
    if (!width || !height) return;
    const aspect = width / height, halfHeight = Math.max(2.05, 4.65 / aspect);
    camera.top = halfHeight; camera.bottom = -halfHeight;
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setSize(width, height, false);
    positionPads();
  }
  function positionPads() {
    camera.updateMatrixWorld();
    for (const [i, hit] of hitPads.entries()) {
      const pos = caps[i].position.clone().project(camera);
      hit.style.left = (pos.x + 1) * 50 + '%'; hit.style.top = (1 - pos.y) * 50 + '%';
      hit.style.width = Math.max(30, .84 * root.clientHeight / (camera.top - camera.bottom)) + 'px';
    }
    renderer.render(world, camera);
  }
  controls.addEventListener('change', positionPads);
  root.replaceChildren(canvas, ...hitPads);
  new ResizeObserver(resize).observe(root);
  resize();
  return (levels: number, winner: number) => {
    lenses.forEach((lens, i) => {
      const lit = winner === i + 1;
      lens.color.set(lit ? (i === 0 ? '#a3edff' : '#ffc4a1') : lensColors[i]).multiplyScalar(lit ? 1 : .43);
      lens.emissive.set(lit ? lensColors[i] : '#000000');
      caps[i].position.y = levels & (1 << i) ? .335 : .405;
      hitPads[i].setAttribute('aria-pressed', String(Boolean(levels & (1 << i))));
    });
    renderer.render(world, camera);
  };
}
