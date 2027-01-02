import * as THREE from 'three';
import { DragonAppearance, RiderAppearance } from '../models/game.data';

export interface DragonRig {
  root: THREE.Group;
  body: THREE.Group;
  neckPivot: THREE.Group;
  jawPivot: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  tailSegments: THREE.Group[];
  saddleSocket: THREE.Object3D;
  muzzleSocket: THREE.Object3D;
  clawSocket: THREE.Object3D;
  hornGroup: THREE.Group;
  wingArmorGroupLeft: THREE.Group;
  wingArmorGroupRight: THREE.Group;
  scaleMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  membraneMat: THREE.MeshStandardMaterial;
  plasmaMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  reactorLight: THREE.PointLight;
  flameLight: THREE.PointLight;
}

export interface RiderRig {
  root: THREE.Group;
  torso: THREE.Group;
  cloakPivot: THREE.Group;
  helmetGroup: THREE.Group;
  pauldronGroup: THREE.Group;
  weaponPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  runeOrb: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  armorMat: THREE.MeshStandardMaterial;
  clothMat: THREE.MeshStandardMaterial;
  runeMat: THREE.MeshStandardMaterial;
}

export function createAshGroundTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  actx.fillStyle = '#2d2a28';
  actx.fillRect(0, 0, size, size);

  // Subtle ash & basalt stratification
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 6;
    const shade = 30 + Math.floor(Math.random() * 34);
    const warm = Math.floor(Math.random() * 10);
    actx.fillStyle = `rgba(${shade + warm}, ${shade + Math.floor(warm * 0.5)}, ${shade}, 0.24)`;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }

  // Cracked scorched veins
  actx.strokeStyle = 'rgba(18, 16, 15, 0.5)';
  actx.lineWidth = 1.5;
  for (let i = 0; i < 42; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    actx.beginPath();
    actx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 44;
      y += (Math.random() - 0.5) * 44;
      actx.lineTo(x, y);
    }
    actx.stroke();
  }

  // Tiny warm ember flecks buried in ash
  for (let i = 0; i < 80; i++) {
    actx.fillStyle = 'rgba(217, 107, 39, 0.16)';
    actx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.colorSpace = THREE.SRGBColorSpace;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3000; i++) {
    const v = 155 + Math.floor(Math.random() * 85);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(Math.random() * size, Math.random() * size, 5, 5);
  }
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);

  return { map, roughnessMap };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const flatCore = THREE.MathUtils.smoothstep(dist, 34, 95);
  const hills =
    Math.sin(x * 0.032) * Math.cos(z * 0.03) * 7.5 +
    Math.sin(x * 0.075 + 1.2) * Math.sin(z * 0.068 - 0.5) * 3.2;
  const ridge = Math.sin(x * 0.018 - z * 0.022) * 5.2 * THREE.MathUtils.smoothstep(dist, 80, 220);
  // Endless distant mountain ranges & rolling valleys with no outer wall or world boundary
  const macro =
    (Math.sin(x * 0.0055 + 0.4) * Math.cos(z * 0.0062 - 0.3) * 0.5 + 0.5) *
    (Math.cos(x * 0.011 - z * 0.009) * 0.5 + 0.5);
  const endlessPeaks = macro * 42 * THREE.MathUtils.smoothstep(dist, 190, 340);
  // Slightly sunken lava basin on south-east
  const lavaDist = Math.hypot(x - 42, z - 44);
  const basin = -THREE.MathUtils.smoothstep(34 - lavaDist, 0, 22) * 3.6;
  let h = flatCore * hills + ridge + endlessPeaks + basin;
  // Flat sheltered plateau for the Great Cave Mountain & landing approach
  const caveDist = Math.hypot(x + 86, z - 48);
  const caveFlat = 1 - THREE.MathUtils.smoothstep(caveDist, 18, 42);
  h = THREE.MathUtils.lerp(h, 1.2, caveFlat);
  // Flat meadow clearing for the War Camp on the south road
  const campDist = Math.hypot(x + 14, z - 114);
  const campFlat = 1 - THREE.MathUtils.smoothstep(campDist, 22, 48);
  h = THREE.MathUtils.lerp(h, 0.8, campFlat);
  // Small sheltered clearing for the Rider's Healing Rock right beside the War Camp
  const shelterDist = Math.hypot(x + 46, z - 126);
  const shelterFlat = 1 - THREE.MathUtils.smoothstep(shelterDist, 10, 22);
  h = THREE.MathUtils.lerp(h, 0.85, shelterFlat);
  // Majestic elevated basalt plateau for Galbatorix's Castle (north-west)
  const castleDist = Math.hypot(x + 135, z + 148);
  const castleFlat = 1 - THREE.MathUtils.smoothstep(castleDist, 32, 62);
  h = THREE.MathUtils.lerp(h, 5.2, castleFlat);
  // Sheltered flat plateaus under the additional dragon caves scattered across the world
  for (const c of EXTRA_CAVE_COORDS) {
    const cd = Math.hypot(x - c.x, z - c.z);
    if (cd < 46) {
      const cf = 1 - THREE.MathUtils.smoothstep(cd, 18, 44);
      h = THREE.MathUtils.lerp(h, 1.4, cf);
    }
  }
  return h;
}

export const EXTRA_CAVE_COORDS: { x: number; z: number; name: string }[] = [
  { x: 310, z: 145, name: 'Východní dračí hnízdo' },
  { x: 110, z: -390, name: 'Severní skalní sluj' },
  { x: -460, z: -85, name: 'Západní horský úkryt' },
  { x: 170, z: 520, name: 'Jižní dračí hora' },
  { x: 600, z: -485, name: 'Severovýchodní štít' },
  { x: -640, z: 455, name: 'Jihozápadní propast' },
];

export function createSkyDomeTexture(topHex = '#181c26', horizonHex = '#593d30', sunHex = '#ffcb8c'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.45, '#2b2833');
  grad.addColorStop(0.72, horizonHex);
  grad.addColorStop(1.0, '#141215');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle ash clouds banding
  for (let i = 0; i < 65; i++) {
    const cx = Math.random() * c.width;
    const cy = 120 + Math.random() * 260;
    const w = 90 + Math.random() * 240;
    const h = 14 + Math.random() * 34;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.55);
    g.addColorStop(0, 'rgba(220, 178, 142, 0.08)');
    g.addColorStop(1, 'rgba(220, 178, 142, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun piercing through ash clouds
  const sx = 640;
  const sy = 280;
  const sunGlow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
  sunGlow.addColorStop(0.0, sunHex);
  sunGlow.addColorStop(0.18, 'rgba(255, 190, 118, 0.65)');
  sunGlow.addColorStop(0.55, 'rgba(217, 107, 39, 0.16)');
  sunGlow.addColorStop(1.0, 'rgba(217, 107, 39, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, c.width, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLavaTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4f160a';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 28;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255, 176, 66, 0.85)');
    g.addColorStop(0.45, 'rgba(220, 74, 24, 0.55)');
    g.addColorStop(1, 'rgba(79, 22, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDragonRig(initial: DragonAppearance): DragonRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 2.6;
  root.add(body);

  const scaleMat = new THREE.MeshStandardMaterial({
    color: initial.scaleColor,
    roughness: 0.48,
    metalness: 0.35,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: initial.armorColor,
    roughness: 0.28,
    metalness: 0.82,
  });
  const membraneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initial.scaleColor).offsetHSL(0, 0.05, 0.06),
    roughness: 0.72,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: initial.plasmaColor,
    emissive: initial.plasmaColor,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: initial.plasmaColor,
    emissive: initial.plasmaColor,
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });

  // Main torso (biomechanical hull)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 3.8), scaleMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Tapered chest keel
  const chestKeel = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 6), armorMat);
  chestKeel.rotation.x = Math.PI / 2;
  chestKeel.position.set(0, -0.25, 1.9);
  chestKeel.castShadow = true;
  body.add(chestKeel);

  // Glowing plasma reactor core exposed through ribcage
  const reactor = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), plasmaMat);
  reactor.position.set(0, -0.15, 0.8);
  body.add(reactor);

  const reactorLight = new THREE.PointLight(initial.plasmaColor, 5, 14, 1.6);
  reactorLight.position.set(0, -0.15, 0.8);
  body.add(reactorLight);

  // Armored dorsal rib plates
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.35 - i * 0.12, 0.26, 0.34), armorMat);
    rib.position.set(0, 0.72, 1.25 - i * 0.7);
    rib.rotation.x = -0.15;
    rib.castShadow = true;
    body.add(rib);

    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75 + (i === 1 ? 0.2 : 0), 4), armorMat);
    spine.position.set(0, 1.12, 1.25 - i * 0.7);
    spine.rotation.x = -0.35;
    spine.castShadow = true;
    body.add(spine);
  }

  // Saddle socket on dragon back
  const saddleBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.15), armorMat);
  saddleBase.position.set(0, 0.9, 0.2);
  body.add(saddleBase);

  const saddleSocket = new THREE.Object3D();
  saddleSocket.position.set(0, 1.05, 0.18);
  body.add(saddleSocket);

  // Claw grip socket underneath torso
  const clawSocket = new THREE.Object3D();
  clawSocket.position.set(0, -1.65, 0.6);
  body.add(clawSocket);

  // Legs (4 sturdy clawed limbs)
  const legPositions: [number, number, number][] = [
    [-1.18, -0.65, 1.25],
    [1.18, -0.65, 1.25],
    [-1.15, -0.6, -1.25],
    [1.15, -0.6, -1.25],
  ];
  legPositions.forEach(([lx, ly, lz], idx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.25, 0.66), scaleMat);
    upper.position.y = -0.5;
    upper.castShadow = true;
    leg.add(upper);

    const shinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 0.35), armorMat);
    shinGuard.position.set(0, -1.25, 0.2);
    shinGuard.castShadow = true;
    leg.add(shinGuard);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.96), armorMat);
    foot.position.set(0, -1.8, idx < 2 ? 0.22 : 0.15);
    foot.castShadow = true;
    leg.add(foot);
    body.add(leg);
  });

  // Articulated neck + head + hinged jaw
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.45, 1.75);
  body.add(neckPivot);

  const neck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.85, 1.9, 6), scaleMat);
  neck1.rotation.x = Math.PI * 0.32;
  neck1.position.set(0, 0.55, 0.85);
  neck1.castShadow = true;
  neckPivot.add(neck1);

  const neckPlate = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 1.5), armorMat);
  neckPlate.position.set(0, 1.0, 0.8);
  neckPlate.rotation.x = -0.55;
  neckPivot.add(neckPlate);

  const head = new THREE.Group();
  head.position.set(0, 1.18, 1.95);
  neckPivot.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 1.75), scaleMat);
  skull.position.set(0, 0.08, 0.5);
  skull.castShadow = true;
  head.add(skull);

  const snoutArmor = new THREE.Mesh(new THREE.ConeGeometry(0.64, 1.45, 4), armorMat);
  snoutArmor.rotation.x = Math.PI / 2;
  snoutArmor.rotation.y = Math.PI / 4;
  snoutArmor.scale.set(1.0, 1.0, 0.68);
  snoutArmor.position.set(0, 0.14, 1.55);
  snoutArmor.castShadow = true;
  head.add(snoutArmor);

  // Glowing eyes
  const eyeGeo = new THREE.BoxGeometry(0.18, 0.12, 0.28);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.56, 0.24, 0.92);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.56, 0.24, 0.92);
  head.add(eyeL, eyeR);

  // Hinged jaw
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.22, 0.25);
  head.add(jawPivot);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 1.65), armorMat);
  jawMesh.position.set(0, -0.1, 0.82);
  jawMesh.castShadow = true;
  jawPivot.add(jawMesh);

  // Inner throat plasma glow
  const throatGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), plasmaMat);
  throatGlow.position.set(0, -0.02, 1.15);
  jawPivot.add(throatGlow);

  // Muzzle socket for flame breath
  const muzzleSocket = new THREE.Object3D();
  muzzleSocket.position.set(0, -0.05, 2.05);
  head.add(muzzleSocket);

  const flameLight = new THREE.PointLight(initial.plasmaColor, 0, 26, 1.4);
  flameLight.position.set(0, 0, 2.4);
  head.add(flameLight);

  // Swappable horn group (male vs female + horn variant)
  const hornGroup = new THREE.Group();
  hornGroup.position.set(0, 0.36, 0.18);
  head.add(hornGroup);

  // Wing factory using beveled swept shape
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(2.4, 1.35);
  wingShape.lineTo(5.6, 0.7);
  wingShape.lineTo(6.4, -1.5);
  wingShape.lineTo(4.2, -1.1);
  wingShape.lineTo(3.1, -2.1);
  wingShape.lineTo(1.5, -1.35);
  wingShape.lineTo(0, -1.8);
  wingShape.closePath();

  const wingGeo = new THREE.ShapeGeometry(wingShape);

  const makeWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.05, 0.62, 0.65);

    const mainSpar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 0.28), armorMat);
    mainSpar.position.set(side * 1.6, 0.6, -0.15);
    mainSpar.rotation.z = side * 0.38;
    mainSpar.castShadow = true;
    pivot.add(mainSpar);

    const outerSpar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.2), armorMat);
    outerSpar.position.set(side * 4.3, 0.92, -0.35);
    outerSpar.rotation.z = -side * 0.14;
    outerSpar.castShadow = true;
    pivot.add(outerSpar);

    const membrane = new THREE.Mesh(wingGeo, membraneMat);
    membrane.rotation.x = -Math.PI / 2;
    membrane.scale.x = side;
    membrane.position.set(0, 0.15, 0.15);
    membrane.castShadow = true;
    pivot.add(membrane);

    const wingArmorGroup = new THREE.Group();
    pivot.add(wingArmorGroup);

    body.add(pivot);
    return { pivot, wingArmorGroup };
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // Articulated tail
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = body;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.1 : 0, i === 0 ? -1.9 : -1.28);
    const radiusTop = 0.66 - i * 0.12;
    const radiusBot = Math.max(0.12, 0.52 - i * 0.12);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusBot, radiusTop, 1.4, 6), i % 2 === 0 ? scaleMat : armorMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = -0.6;
    mesh.castShadow = true;
    seg.add(mesh);

    if (i === 3) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 4), armorMat);
      blade.rotation.x = -Math.PI / 2;
      blade.scale.set(1.0, 1.0, 0.35);
      blade.position.set(0, 0, -1.6);
      seg.add(blade);
    }

    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  const rig: DragonRig = {
    root,
    body,
    neckPivot,
    jawPivot,
    leftWingPivot: leftWing.pivot,
    rightWingPivot: rightWing.pivot,
    tailSegments,
    saddleSocket,
    muzzleSocket,
    clawSocket,
    hornGroup,
    wingArmorGroupLeft: leftWing.wingArmorGroup,
    wingArmorGroupRight: rightWing.wingArmorGroup,
    scaleMat,
    armorMat,
    membraneMat,
    plasmaMat,
    eyeMat,
    reactorLight,
    flameLight,
  };

  applyDragonAppearance(rig, initial);
  return rig;
}

export function applyDragonAppearance(rig: DragonRig, app: DragonAppearance): void {
  rig.scaleMat.color.set(app.scaleColor);
  rig.armorMat.color.set(app.armorColor);
  rig.membraneMat.color.set(new THREE.Color(app.scaleColor).offsetHSL(0, 0.04, 0.08));
  rig.plasmaMat.color.set(app.plasmaColor);
  rig.plasmaMat.emissive.set(app.plasmaColor);
  rig.eyeMat.color.set(app.plasmaColor);
  rig.eyeMat.emissive.set(app.plasmaColor);
  rig.reactorLight.color.set(app.plasmaColor);
  rig.flameLight.color.set(app.plasmaColor);

  // Male vs female distinct 3D silhouette scale & proportions
  const isMale = app.gender === 'male';
  rig.body.scale.set(isMale ? 1.08 : 0.9, isMale ? 1.04 : 0.92, isMale ? 1.0 : 1.06);
  rig.leftWingPivot.scale.set(isMale ? 1.0 : 1.12, 1.0, isMale ? 1.0 : 0.94);
  rig.rightWingPivot.scale.set(isMale ? 1.0 : 1.12, 1.0, isMale ? 1.0 : 0.94);

  // Rebuild horn silhouette cleanly
  while (rig.hornGroup.children.length > 0) {
    const ch = rig.hornGroup.children[0];
    rig.hornGroup.remove(ch);
  }
  const hornLen = (isMale ? 2.1 : 1.7) + app.hornVariant * 0.25;
  const hornRad = isMale ? 0.19 : 0.13;
  [-1, 1].forEach((side) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(hornRad, hornLen, 5), rig.armorMat);
    if (app.hornVariant === 0) {
      horn.position.set(side * 0.45, 0.45, -0.55);
      horn.rotation.x = isMale ? -0.95 : -1.2;
      horn.rotation.z = -side * (isMale ? 0.3 : 0.18);
    } else if (app.hornVariant === 1) {
      horn.position.set(side * 0.62, 0.65, -0.35);
      horn.rotation.x = -0.65;
      horn.rotation.z = -side * 0.52;
    } else {
      horn.position.set(side * 0.38, 0.85, -0.15);
      horn.rotation.x = -0.3;
      horn.rotation.z = -side * 0.22;
    }
    horn.castShadow = true;
    rig.hornGroup.add(horn);
  });
  if (!isMale) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.9, 4), rig.plasmaMat);
    crest.position.set(0, 0.52, -0.25);
    crest.rotation.x = -1.0;
    rig.hornGroup.add(crest);
  }

  // Rebuild wing armor plates
  [rig.wingArmorGroupLeft, rig.wingArmorGroupRight].forEach((grp, idx) => {
    while (grp.children.length > 0) grp.remove(grp.children[0]);
    const side = idx === 0 ? -1 : 1;
    const plateCount = app.wingArmorVariant === 0 ? 1 : app.wingArmorVariant === 1 ? 3 : 5;
    for (let i = 0; i < plateCount; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.72), rig.armorMat);
      p.position.set(side * (0.9 + i * 0.92), 0.36 + (i < 2 ? i * 0.28 : 0.45), -0.12);
      p.rotation.z = side * (i < 2 ? 0.32 : -0.15);
      grp.add(p);
    }
  });
}

export function buildRiderRig(initial: RiderAppearance): RiderRig {
  const root = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({
    color: initial.armorColor,
    roughness: 0.3,
    metalness: 0.8,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: initial.clothColor,
    roughness: 0.82,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#c9a489',
    roughness: 0.65,
    metalness: 0.04,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: initial.runeColor,
    emissive: initial.runeColor,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });

  // Legs
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.9, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.9, 0.28), armorMat);
    mesh.position.y = -0.45;
    mesh.castShadow = true;
    leg.add(mesh);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);

  const torso = new THREE.Group();
  torso.position.y = 1.35;
  root.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.86, 0.38), armorMat);
  chest.castShadow = true;
  torso.add(chest);

  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.42), clothMat);
  tabard.position.y = -0.35;
  torso.add(tabard);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  head.position.y = 0.68;
  head.castShadow = true;
  torso.add(head);

  // Optional gothic helmet
  const helmetGroup = new THREE.Group();
  helmetGroup.position.y = 0.7;
  const helmDome = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.36, 8), armorMat);
  const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.44), clothMat);
  helmCrest.position.set(0, 0.22, -0.04);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.14), runeMat);
  visor.position.set(0, 0.02, 0.22);
  helmetGroup.add(helmDome, helmCrest, visor);
  torso.add(helmetGroup);

  // Optional pauldrons
  const pauldronGroup = new THREE.Group();
  [-0.44, 0.44].forEach((px) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), armorMat);
    p.scale.set(1.1, 0.75, 1.0);
    p.position.set(px, 0.34, 0);
    p.castShadow = true;
    pauldronGroup.add(p);
  });
  torso.add(pauldronGroup);

  // Optional flowing cloak
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.38, -0.2);
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.38), clothMat);
  cloak.position.set(0, -0.68, -0.08);
  cloak.rotation.x = 0.16;
  cloak.castShadow = true;
  cloakPivot.add(cloak);
  torso.add(cloakPivot);

  // Weapon (gothic runic halberd)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.46, 0.06, 0.15);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 6), armorMat);
  shaft.position.y = 0.3;
  shaft.rotation.x = 0.45;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 4), runeMat);
  tip.position.set(0, 1.25, 0.44);
  tip.rotation.x = 0.45;
  weaponPivot.add(shaft, tip);
  torso.add(weaponPivot);

  // Glowing Ancient Code palm mark
  const runeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), runeMat);
  runeOrb.position.set(-0.46, -0.02, 0.28);
  torso.add(runeOrb);

  // Defensive shield sphere (visible during B / Shield)
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.45, 1),
    new THREE.MeshBasicMaterial({
      color: initial.runeColor,
      wireframe: true,
      transparent: true,
      opacity: 0,
    })
  );
  shieldMesh.position.y = 1.25;
  root.add(shieldMesh);

  const rig: RiderRig = {
    root,
    torso,
    cloakPivot,
    helmetGroup,
    pauldronGroup,
    weaponPivot,
    leftLeg,
    rightLeg,
    runeOrb,
    shieldMesh,
    armorMat,
    clothMat,
    runeMat,
  };
  applyRiderAppearance(rig, initial);
  return rig;
}

export function applyRiderAppearance(rig: RiderRig, app: RiderAppearance): void {
  rig.armorMat.color.set(app.armorColor);
  rig.clothMat.color.set(app.clothColor);
  rig.runeMat.color.set(app.runeColor);
  rig.runeMat.emissive.set(app.runeColor);
  (rig.shieldMesh.material as THREE.MeshBasicMaterial).color.set(app.runeColor);

  const isMale = app.gender === 'male';
  rig.torso.scale.set(isMale ? 1.06 : 0.88, isMale ? 1.04 : 0.96, isMale ? 1.02 : 0.9);
  rig.root.scale.setScalar(isMale ? 1.05 : 0.97);
  rig.helmetGroup.visible = app.showHelmet;
  rig.cloakPivot.visible = app.showCloak;
  rig.pauldronGroup.visible = app.showPauldrons;
}

export function buildCitadelTower(): {
  group: THREE.Group;
  turretHead: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  hullMeshes: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1e2128', roughness: 0.42, metalness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#343230', roughness: 0.84, metalness: 0.15 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#7c6442', roughness: 0.32, metalness: 0.85 });
  const coreMat = new THREE.MeshStandardMaterial({ color: '#d95432', emissive: '#d95432', emissiveIntensity: 2.4, roughness: 0.2 });

  const hullMeshes: THREE.Mesh[] = [];

  // Stepped gothic bastion base
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 2.2, 8), stoneMat);
  plinth.position.y = 1.1;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  hullMeshes.push(plinth);

  const midTower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 9.5, 6), ironMat);
  midTower.position.y = 6.8;
  midTower.castShadow = true;
  midTower.receiveShadow = true;
  group.add(midTower);
  hullMeshes.push(midTower);

  // 6 brutalist gothic buttresses
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.1, 11.2, 1.8), ironMat);
    buttress.position.set(Math.cos(a) * 3.8, 5.8, Math.sin(a) * 3.8);
    buttress.rotation.y = -a + Math.PI / 2;
    buttress.castShadow = true;
    group.add(buttress);
    hullMeshes.push(buttress);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.8, 4), brassMat);
    spire.position.set(Math.cos(a) * 3.8, 13.0, Math.sin(a) * 3.8);
    group.add(spire);
  }

  // Dying First Core furnace window
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 1), coreMat);
  coreMesh.position.y = 8.4;
  group.add(coreMesh);

  const coreLight = new THREE.PointLight('#e66033', 9, 24, 1.5);
  coreLight.position.y = 8.4;
  group.add(coreLight);

  // Top harpoon turret
  const turretHead = new THREE.Group();
  turretHead.position.y = 12.2;
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 1.4, 8), ironMat);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 5.2), brassMat);
  rail.position.set(0, 0.5, 2.1);
  const harpoonTip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 4), coreMat);
  harpoonTip.rotation.x = Math.PI / 2;
  harpoonTip.position.set(0, 0.5, 5.0);
  turretHead.add(turretBase, rail, harpoonTip);
  group.add(turretHead);

  return { group, turretHead, coreMesh, coreMat, hullMeshes };
}

export function buildFallenMech(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.62, metalness: 0.68 });
  const rustMat = new THREE.MeshStandardMaterial({ color: '#4d3328', roughness: 0.85, metalness: 0.35 });

  // Half-buried torso + curved ribs
  const chest = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.2, 8.2), hullMat);
  chest.rotation.set(0.28, 0.4, -0.22);
  chest.position.y = 1.1;
  chest.castShadow = true;
  chest.receiveShadow = true;
  g.add(chest);

  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.32, 6, 12, Math.PI * 0.8), rustMat);
    rib.position.set(i * 1.4 - 2.0, 2.2, 0.4);
    rib.rotation.set(0.2, 0.55, -0.35);
    rib.castShadow = true;
    g.add(rib);
  }

  // Raised broken mech arm reaching into the ash sky
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 9.5, 1.8), hullMat);
  arm.position.set(-2.5, 4.2, -1.8);
  arm.rotation.set(-0.35, 0.2, 0.42);
  arm.castShadow = true;
  g.add(arm);

  return g;
}

export function buildSoldierMesh(accentColor: string): { group: THREE.Group; banner: THREE.Mesh } {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: '#292c34', roughness: 0.45, metalness: 0.72 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.75, metalness: 0.12 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.34), ironMat);
  body.position.y = 1.15;
  body.castShadow = true;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.26), ironMat);
  legs.position.y = 0.36;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), ironMat);
  head.position.y = 1.88;
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), ironMat);
  spear.position.set(0.38, 1.35, 0.12);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.04), cloakMat);
  banner.position.set(0.38, 2.1, 0.12);
  group.add(body, legs, head, spear, banner);
  return { group, banner };
}

export function buildSunkenCathedral(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#39414a', roughness: 0.8, metalness: 0.16 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#708496', roughness: 0.38, metalness: 0.58 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#6ec4dc',
    emissive: '#2f6b82',
    emissiveIntensity: 0.9,
    roughness: 0.15,
    transparent: true,
    opacity: 0.65,
  });

  // Nave floor dais
  const floor = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 32), stoneMat);
  floor.position.y = 0.6;
  floor.receiveShadow = true;
  g.add(floor);

  // Gothic arches down the nave (big enough to fly a dragon through!)
  for (let i = 0; i < 4; i++) {
    const z = -11 + i * 7.5;
    [-8.5, 8.5].forEach((x) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.1, 18, 2.1), stoneMat);
      col.position.set(x, 9.5, z);
      col.castShadow = true;
      g.add(col);
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(8.5, 1.05, 6, 16, Math.PI), trimMat);
    arch.position.set(0, 18, z);
    arch.castShadow = true;
    g.add(arch);
  }

  // Tall shattered rose window facade
  const wall = new THREE.Mesh(new THREE.BoxGeometry(19, 14, 1.6), stoneMat);
  wall.position.set(0, 8, -14.5);
  g.add(wall);
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.6, 12), glassMat);
  rose.rotation.x = Math.PI / 2;
  rose.position.set(0, 12.5, -13.6);
  g.add(rose);

  const glow = new THREE.PointLight('#6ec4dc', 10, 32, 1.4);
  glow.position.set(0, 10, -8);
  g.add(glow);

  return g;
}

export function buildStoneArch(): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: '#3b302c', roughness: 0.9, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#27292e', roughness: 0.4, metalness: 0.7 });

  const arch = new THREE.Mesh(new THREE.TorusGeometry(13.5, 2.9, 7, 18, Math.PI), rockMat);
  arch.position.y = 1.5;
  arch.castShadow = true;
  arch.receiveShadow = true;
  g.add(arch);

  const band = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.55, 5, 18, Math.PI), ironMat);
  band.position.y = 1.5;
  g.add(band);

  return g;
}

export function buildForgeBridge(): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: '#25262c', roughness: 0.4, metalness: 0.8 });
  const emberMat = new THREE.MeshStandardMaterial({ color: '#e87a2c', emissive: '#e87a2c', emissiveIntensity: 2.2 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.2, 34), ironMat);
  deck.position.y = 2.8;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  for (let i = -2; i <= 2; i++) {
    const z = i * 6.5;
    [-3.4, 3.4].forEach((x) => {
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 1.6, 6), ironMat);
      brazier.position.set(x, 4.1, z);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), emberMat);
      flame.position.set(x, 5.2, z);
      g.add(brazier, flame);
    });
  }
  return g;
}

export const CAVE_ELEVATION = 24;

export function buildGreatCaveMountain(withLights = true): THREE.Group {
  const g = new THREE.Group();
  const darkRock = new THREE.MeshStandardMaterial({ color: '#28272c', roughness: 0.94, metalness: 0.08 });
  const ridgeRock = new THREE.MeshStandardMaterial({ color: '#383439', roughness: 0.88, metalness: 0.12 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#2f2b29', roughness: 0.96, metalness: 0.04 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#ff9d4a',
    emissive: '#d96b27',
    emissiveIntensity: 1.9,
    roughness: 0.22,
    metalness: 0.2,
  });

  // Massive sheer cliff pedestal lifting the cavern high above the valley
  const cliffH = CAVE_ELEVATION + 6;
  const cliffCore = new THREE.Mesh(new THREE.BoxGeometry(50, cliffH, 52), darkRock);
  cliffCore.position.set(0, cliffH / 2 - 6, -6);
  cliffCore.castShadow = true;
  cliffCore.receiveShadow = true;
  g.add(cliffCore);

  const frontButtress = new THREE.Mesh(new THREE.CylinderGeometry(17, 30, cliffH, 7), ridgeRock);
  frontButtress.position.set(0, cliffH / 2 - 6, 12);
  frontButtress.scale.set(1.15, 1.0, 0.95);
  frontButtress.castShadow = true;
  frontButtress.receiveShadow = true;
  g.add(frontButtress);

  [-28, 28].forEach((side) => {
    const flankSpire = new THREE.Mesh(new THREE.ConeGeometry(28, CAVE_ELEVATION + 46, 6), ridgeRock);
    flankSpire.position.set(side, (CAVE_ELEVATION + 46) / 2 - 4, -8);
    flankSpire.scale.set(1.0, 1.0, 1.3);
    flankSpire.rotation.z = side < 0 ? -0.14 : 0.14;
    flankSpire.castShadow = true;
    flankSpire.receiveShadow = true;
    g.add(flankSpire);
  });

  // Elevated sky-cave sanctuary perched high on the cliff face
  const cavern = new THREE.Group();
  cavern.position.y = CAVE_ELEVATION;
  g.add(cavern);

  // Flat cave interior floor & protruding dragon landing ledge outside mouth
  const floor = new THREE.Mesh(new THREE.BoxGeometry(34, 2.0, 56), floorMat);
  floor.position.set(0, -0.6, 2);
  floor.receiveShadow = true;
  cavern.add(floor);

  // Left & Right massive cavern walls leaving a wide 20m tunnel opening
  [-19, 19].forEach((side) => {
    const flank = new THREE.Mesh(new THREE.BoxGeometry(18, 24, 40), darkRock);
    flank.position.set(side, 11.5, -2);
    flank.rotation.y = side < 0 ? 0.08 : -0.08;
    flank.castShadow = true;
    flank.receiveShadow = true;
    cavern.add(flank);

    // Outer sloped rock shoulders
    const shoulder = new THREE.Mesh(new THREE.ConeGeometry(22, 42, 6), ridgeRock);
    shoulder.position.set(side * 1.45, 20, -4);
    shoulder.scale.set(1.0, 1.0, 1.35);
    shoulder.rotation.z = side < 0 ? -0.18 : 0.18;
    shoulder.castShadow = true;
    shoulder.receiveShadow = true;
    cavern.add(shoulder);
  });

  // Back sealed cavern wall (creating a deep 36m shelter!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(44, 30, 14), darkRock);
  backWall.position.set(0, 14, -24);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  cavern.add(backWall);

  // Massive vaulted cave roof arch
  for (let i = 0; i < 4; i++) {
    const z = 12 - i * 9;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(13.5, 4.2, 7, 16, Math.PI), darkRock);
    arch.position.set(0, 8.5, z);
    arch.castShadow = true;
    arch.receiveShadow = true;
    cavern.add(arch);
  }

  // Towering jagged mountain peak rising directly above the elevated cavern roof
  const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(34, 68, 7), ridgeRock);
  mainPeak.position.set(0, 50, -10);
  mainPeak.scale.set(1.15, 1.0, 1.1);
  mainPeak.castShadow = true;
  mainPeak.receiveShadow = true;
  cavern.add(mainPeak);

  const subPeak1 = new THREE.Mesh(new THREE.ConeGeometry(22, 48, 6), darkRock);
  subPeak1.position.set(-22, 36, -16);
  subPeak1.rotation.z = 0.12;
  subPeak1.castShadow = true;
  cavern.add(subPeak1);

  const subPeak2 = new THREE.Mesh(new THREE.ConeGeometry(20, 44, 6), darkRock);
  subPeak2.position.set(24, 34, -14);
  subPeak2.rotation.z = -0.14;
  subPeak2.castShadow = true;
  cavern.add(subPeak2);

  // Glowing stalactites / entrance crystals & ledge beacons visible from far below
  [-11, 11].forEach((x) => {
    const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), crystalMat);
    c1.scale.set(0.7, 2.2, 0.7);
    c1.position.set(x, 2.6, 17);
    cavern.add(c1);

    const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), crystalMat);
    c2.scale.set(0.7, 1.8, 0.7);
    c2.position.set(x * 0.85, 2.2, 2);
    cavern.add(c2);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), crystalMat);
    beacon.scale.set(0.85, 2.6, 0.85);
    beacon.position.set(x * 1.15, 2.4, 27);
    cavern.add(beacon);
  });

  // Hanging ceiling stalactites inside entrance
  for (let i = -2; i <= 2; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.7, 4.2 + (Math.abs(i) === 1 ? 1.5 : 0), 5), darkRock);
    s.rotation.x = Math.PI;
    s.position.set(i * 3.8, 17.5, 13);
    cavern.add(s);
  }

  // Warm sheltered dragon nest inside the elevated sky cave
  const nest = new THREE.Mesh(
    new THREE.TorusGeometry(3.6, 0.85, 6, 14),
    new THREE.MeshStandardMaterial({ color: '#4c3f34', roughness: 0.92 })
  );
  nest.rotation.x = Math.PI / 2;
  nest.position.set(0, 0.7, -9);
  cavern.add(nest);

  // Subtle ancient rune ward marking the dragon-only cave threshold
  const wardArch = new THREE.Mesh(
    new THREE.TorusGeometry(11.4, 0.22, 8, 28, Math.PI),
    new THREE.MeshBasicMaterial({
      color: '#f5a151',
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  wardArch.position.set(0, 1.5, 16.5);
  cavern.add(wardArch);

  const wardLine = new THREE.Mesh(
    new THREE.PlaneGeometry(22.4, 0.28),
    new THREE.MeshBasicMaterial({
      color: '#d96b27',
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  wardLine.rotation.x = -Math.PI / 2;
  wardLine.position.set(0, 0.46, 16.5);
  cavern.add(wardLine);

  if (withLights) {
    const caveLight = new THREE.PointLight('#ff9242', 26, 56, 1.3);
    caveLight.position.set(0, 9.5, -4);
    cavern.add(caveLight);

    const mouthLight = new THREE.PointLight('#e87a2c', 18, 42, 1.4);
    mouthLight.position.set(0, 5.5, 22);
    cavern.add(mouthLight);
  }

  return g;
}

export function buildWarCamp(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#423225', roughness: 0.92, metalness: 0.04 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2d34', roughness: 0.45, metalness: 0.72 });
  const tentCanvasMat = new THREE.MeshStandardMaterial({ color: '#6b5c49', roughness: 0.95, metalness: 0.02 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#8f2d29', roughness: 0.82, metalness: 0.05 });
  const azureMat = new THREE.MeshStandardMaterial({ color: '#396175', roughness: 0.82, metalness: 0.05 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#3b393e', roughness: 0.95, metalness: 0.05 });

  // Central campfire stone ring & crossed logs
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.35, 6, 12), stoneMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  g.add(ring);

  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6), woodMat);
    log.rotation.set(Math.PI / 2, 0, (i * Math.PI) / 3);
    log.position.y = 0.24;
    g.add(log);
  }

  const fire = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 2.2, 7),
    new THREE.MeshBasicMaterial({ color: '#ff8a34', transparent: true, opacity: 0.9 })
  );
  fire.position.y = 1.2;
  g.add(fire);

  const fireLight = new THREE.PointLight('#ff8f3a', 22, 42, 1.4);
  fireLight.position.set(0, 3.2, 0);
  g.add(fireLight);

  // 4 pitched gothic tents around the campfire
  const tentPositions: { x: number; z: number; rot: number; bannerMat: THREE.MeshStandardMaterial; scale: number }[] = [
    { x: -10, z: -7, rot: 0.72, bannerMat: azureMat, scale: 1.25 },
    { x: 10, z: -6, rot: -0.78, bannerMat: crimsonMat, scale: 1.1 },
    { x: -11, z: 8, rot: 2.3, bannerMat: crimsonMat, scale: 1.0 },
    { x: 9, z: 9, rot: -2.25, bannerMat: azureMat, scale: 1.15 },
  ];

  for (const tp of tentPositions) {
    const tent = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4.4, 4), tentCanvasMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.6;
    roof.scale.set(1.25, 1.0, 1.0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    tent.add(roof);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.2, 4.5), tp.bannerMat);
    trim.position.y = 0.6;
    trim.castShadow = true;
    tent.add(trim);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 6), ironMat);
    pole.position.y = 3.1;
    tent.add(pole);

    const pennant = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.75), tp.bannerMat);
    pennant.position.set(0.95, 5.75, 0);
    pennant.material.side = THREE.DoubleSide;
    tent.add(pennant);

    tent.position.set(tp.x, 0, tp.z);
    tent.rotation.y = tp.rot;
    tent.scale.setScalar(tp.scale);
    g.add(tent);
  }

  // Defensive wooden palisade stake segments framing the camp
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    // Leave generous entrance gaps facing north toward the Citadel & west toward cave
    if (Math.abs(a - Math.PI * 1.5) < 0.45 || Math.abs(a - Math.PI) < 0.35) continue;
    const stakeX = Math.cos(a) * 18.5;
    const stakeZ = Math.sin(a) * 18.5;
    const seg = new THREE.Group();
    for (let s = -2; s <= 2; s++) {
      const post = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.8 + (s % 2) * 0.5, 5), woodMat);
      post.position.set(s * 0.75, 1.7, 0);
      post.castShadow = true;
      seg.add(post);
    }
    seg.position.set(stakeX, 0, stakeZ);
    seg.rotation.y = -a + Math.PI / 2;
    g.add(seg);
  }

  // Supply crates & weapon rack
  const crateOffsets = [
    [-4.5, 4.2],
    [-3.3, 4.6],
    [4.4, -3.5],
    [5.4, -3.0],
  ];
  for (const [cx, cz] of crateOffsets) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 1.15), woodMat);
    crate.position.set(cx, 0.5, cz);
    crate.rotation.y = cx * 0.4;
    crate.castShadow = true;
    g.add(crate);
  }

  // Tall war standard flanking the northern camp entrance
  [-4.2, 4.2].forEach((sx) => {
    const std = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 9.0, 6), ironMat);
    std.position.set(sx, 4.5, -17.5);
    std.castShadow = true;
    g.add(std);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.8), sx < 0 ? azureMat : crimsonMat);
    flag.position.set(sx, 6.9, -17.4);
    flag.material.side = THREE.DoubleSide;
    g.add(flag);

    const torch = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshBasicMaterial({ color: '#ff9d4a' })
    );
    torch.position.set(sx, 9.25, -17.5);
    g.add(torch);
  });

  return g;
}

export function buildMiniDragonMesh(scaleColor: string, plasmaColor: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: scaleColor, roughness: 0.48, metalness: 0.28 });
  const glowMat = new THREE.MeshBasicMaterial({ color: plasmaColor });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.85, 4, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 5), bodyMat);
  head.rotation.x = Math.PI / 2;
  head.position.set(0, 0.18, 0.78);
  g.add(head);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), glowMat);
  eye.position.set(0.14, 0.26, 0.68);
  const eye2 = eye.clone();
  eye2.position.x = -0.14;
  g.add(eye, eye2);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.0, 4), bodyMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, -0.05, -0.95);
  g.add(tail);

  const wingGeo = new THREE.BoxGeometry(1.4, 0.06, 0.55);
  const leftWing = new THREE.Group();
  const lwMesh = new THREE.Mesh(wingGeo, bodyMat);
  lwMesh.position.x = -0.7;
  leftWing.add(lwMesh);
  leftWing.position.set(-0.22, 0.2, 0.1);
  leftWing.name = 'leftWing';

  const rightWing = new THREE.Group();
  const rwMesh = new THREE.Mesh(wingGeo, bodyMat);
  rwMesh.position.x = 0.7;
  rightWing.add(rwMesh);
  rightWing.position.set(0.22, 0.2, 0.1);
  rightWing.name = 'rightWing';

  g.add(leftWing, rightWing);
  return g;
}

export function buildRiderShelterRock(): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: '#2b2a2f', roughness: 0.94, metalness: 0.08 });
  const darkRockMat = new THREE.MeshStandardMaterial({ color: '#1f1e23', roughness: 0.96, metalness: 0.06 });
  const healMat = new THREE.MeshBasicMaterial({ color: '#5ee0b0' });

  // Thick horseshoe walls enclosing a cozy hollow sanctuary for riders (open front facing +Z toward the War Camp)
  const backWall = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 0), rockMat);
  backWall.scale.set(1.55, 1.15, 0.72);
  backWall.position.set(0, 4.2, -5.8);
  g.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.DodecahedronGeometry(5.6, 0), darkRockMat);
  leftWall.scale.set(0.68, 1.05, 1.45);
  leftWall.position.set(-6.4, 3.6, -1.0);
  leftWall.rotation.y = 0.22;
  g.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.DodecahedronGeometry(5.6, 0), darkRockMat);
  rightWall.scale.set(0.68, 1.05, 1.45);
  rightWall.position.set(6.4, 3.6, -1.0);
  rightWall.rotation.y = -0.22;
  g.add(rightWall);

  // Overhanging stone roof crag sheltering riders from aerial dragon fire & tower bolts
  const roof = new THREE.Mesh(new THREE.DodecahedronGeometry(7.2, 0), rockMat);
  roof.scale.set(1.55, 0.42, 1.28);
  roof.position.set(0, 6.2, -1.8);
  g.add(roof);

  const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 6.5, 5), darkRockMat);
  crownSpire.position.set(-2.2, 9.2, -4.0);
  crownSpire.rotation.z = 0.14;
  g.add(crownSpire);

  const sideSpire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.8, 5), rockMat);
  sideSpire.position.set(3.4, 8.4, -3.4);
  sideSpire.rotation.z = -0.18;
  g.add(sideSpire);

  // Subtle flat moss stone floor inside the grotto
  const floorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7.4, 24),
    new THREE.MeshStandardMaterial({ color: '#26342e', roughness: 0.92, metalness: 0.04 })
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.set(0, 0.08, -0.4);
  g.add(floorDisc);

  // Glowing emerald-teal healing crystal spring inside the back alcove
  const springPool = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 18),
    new THREE.MeshBasicMaterial({ color: '#45c799', transparent: true, opacity: 0.72 })
  );
  springPool.rotation.x = -Math.PI / 2;
  springPool.position.set(0, 0.13, -1.6);
  g.add(springPool);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45 + (i % 2) * 0.25, 0), healMat);
    crystal.scale.set(0.65, 1.9, 0.65);
    crystal.position.set(Math.cos(ang) * 1.45, 0.55, -1.8 + Math.sin(ang) * 1.2);
    crystal.rotation.set((i - 1.5) * 0.15, ang, (i % 2 === 0 ? 1 : -1) * 0.2);
    g.add(crystal);
  }

  const healLight = new THREE.PointLight('#5ee0b0', 14, 22, 1.4);
  healLight.position.set(0, 2.4, -1.2);
  g.add(healLight);

  // Twin entrance marker stones with soft emerald lanterns facing the War Camp (+Z)
  [-4.2, 4.2].forEach((tx) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.6, 5), darkRockMat);
    pillar.position.set(tx, 1.3, 4.8);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), healMat);
    gem.position.set(tx, 2.85, 4.8);
    g.add(pillar, gem);
  });

  return g;
}

export interface WatchtowerHandle {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  turretHead: THREE.Group;
}

export function buildWatchtower(): WatchtowerHandle {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#2e3038', roughness: 0.9, metalness: 0.14 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#1e2027', roughness: 0.92, metalness: 0.18 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#23262d', roughness: 0.52, metalness: 0.72 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#8f2523', roughness: 0.85, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#463327', roughness: 0.88 });

  // Deep buried foundation so tower sits cleanly on sloped hills
  const foundation = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 5.5, 8), darkStoneMat);
  foundation.position.y = 0.5;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  g.add(foundation);

  // Main tapered stone shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 4.4, 15.5, 8), stoneMat);
  shaft.position.y = 10.2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Iron reinforcing bands
  [6.0, 12.2, 17.5].forEach((by) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(3.9 - (by - 6) * 0.06, 0.18, 6, 12), ironMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = by;
    g.add(band);
  });

  // Wooden battlement deck
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.0, 1.1, 8), woodMat);
  deck.position.y = 18.2;
  deck.castShadow = true;
  g.add(deck);

  // Crenelations / merlons
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.0, 0.7), darkStoneMat);
    merlon.position.set(Math.cos(ang) * 4.2, 19.6, Math.sin(ang) * 4.2);
    merlon.rotation.y = -ang + Math.PI / 2;
    merlon.castShadow = true;
    g.add(merlon);
  }

  // Hanging crimson war banners
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.2), crimsonMat);
    banner.position.set(side * 4.15, 13.6, 0);
    banner.rotation.y = Math.PI / 2;
    g.add(banner);
  }

  // Rotating turret brazier head
  const turretHead = new THREE.Group();
  turretHead.position.y = 20.6;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 3.6, 6), ironMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 1.6;
  turretHead.add(barrel);

  const coreMat = new THREE.MeshStandardMaterial({
    color: '#ff9645',
    emissive: '#e65824',
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), coreMat);
  coreMesh.position.y = 0.7;
  turretHead.add(coreMesh);

  const light = new THREE.PointLight('#ff6d30', 18, 36, 1.4);
  light.position.y = 1.2;
  turretHead.add(light);

  g.add(turretHead);
  return { group: g, coreMesh, coreMat, turretHead };
}

export function buildRuinAqueduct(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#39393f', roughness: 0.93, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#26272d', roughness: 0.95, metalness: 0.06 });
  const emberMat = new THREE.MeshBasicMaterial({ color: '#f09e4d' });

  // 4 tall weathered piers spanning across valleys (sunk -4m for sloped terrain)
  const pierXs = [-16.5, -5.5, 5.5, 16.5];
  pierXs.forEach((px, idx) => {
    const height = idx === 3 ? 12.5 : 18.0;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, height, 3.4), idx % 2 === 0 ? stoneMat : darkMat);
    pier.position.set(px, height / 2 - 4, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    g.add(pier);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.9, 4.0), darkMat);
    cap.position.set(px, height - 4.2, 0);
    g.add(cap);
  });

  // 2 intact stone arches + 1 crumbled arch
  [-11, 0].forEach((ax) => {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.4, 1.05, 6, 14, Math.PI), stoneMat);
    arch.position.set(ax, 10.6, 0);
    arch.castShadow = true;
    g.add(arch);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.2, 3.2), stoneMat);
    bridge.position.set(ax, 15.2, 0);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    g.add(bridge);
  });

  // Broken parapet stones along the top deck
  [-15, -9, -2, 4].forEach((bx, i) => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1 + (i % 2) * 0.5, 0.7), darkMat);
    block.position.set(bx, 16.9, 1.25);
    g.add(block);
  });

  // Soft amber lantern hanging beneath the central arch
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), emberMat);
  lantern.position.set(0, 12.0, 0);
  g.add(lantern);

  return g;
}

export function buildObeliskPortal(): { group: THREE.Group; coreRing: THREE.Mesh } {
  const g = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.42, metalness: 0.65 });
  const runeMat = new THREE.MeshBasicMaterial({ color: '#9c7aff' });
  const goldMat = new THREE.MeshBasicMaterial({ color: '#e8a855' });

  // Stepped circular altar dais (deep base for hilly ground)
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 3.2, 8), obsidianMat);
  dais.position.y = -0.6;
  dais.receiveShadow = true;
  g.add(dais);

  // Central jagged obelisk spire
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.45, 15.5, 4), obsidianMat);
  spire.position.y = 8.4;
  spire.castShadow = true;
  g.add(spire);

  const runeTip = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), runeMat);
  runeTip.position.y = 17.1;
  g.add(runeTip);

  // Floating glowing ring around the spire
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.16, 6, 22), goldMat);
  coreRing.position.y = 10.5;
  coreRing.rotation.x = Math.PI * 0.42;
  g.add(coreRing);

  // 4 surrounding leaning monolith shards
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.35;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.95, 7.2, 4), obsidianMat);
    shard.position.set(Math.cos(ang) * 4.2, 3.2, Math.sin(ang) * 4.2);
    shard.rotation.set(Math.sin(ang) * 0.16, ang, -Math.cos(ang) * 0.16);
    shard.castShadow = true;
    g.add(shard);
  }

  return { group: g, coreRing };
}

// Shared lightweight materials for infinite world structures (zero extra PointLights for stable WebGL FPS)
let worldStoneMat: THREE.MeshStandardMaterial | null = null;
let worldDarkStoneMat: THREE.MeshStandardMaterial | null = null;
let worldWoodMat: THREE.MeshStandardMaterial | null = null;
let worldIronMat: THREE.MeshStandardMaterial | null = null;
let worldBannerMat: THREE.MeshStandardMaterial | null = null;
let worldEmberGlowMat: THREE.MeshBasicMaterial | null = null;
let worldRuneCyanMat: THREE.MeshBasicMaterial | null = null;
let worldRuneGoldMat: THREE.MeshBasicMaterial | null = null;

function ensureWorldStructMats() {
  if (!worldStoneMat) {
    worldStoneMat = new THREE.MeshStandardMaterial({ color: '#383a42', roughness: 0.92, metalness: 0.1 });
    worldDarkStoneMat = new THREE.MeshStandardMaterial({ color: '#24262c', roughness: 0.94, metalness: 0.14 });
    worldWoodMat = new THREE.MeshStandardMaterial({ color: '#453328', roughness: 0.88 });
    worldIronMat = new THREE.MeshStandardMaterial({ color: '#262930', roughness: 0.55, metalness: 0.7 });
    worldBannerMat = new THREE.MeshStandardMaterial({ color: '#8a2b27', roughness: 0.84, side: THREE.DoubleSide });
    worldEmberGlowMat = new THREE.MeshBasicMaterial({ color: '#ff8a3d' });
    worldRuneCyanMat = new THREE.MeshBasicMaterial({ color: '#61c6de' });
    worldRuneGoldMat = new THREE.MeshBasicMaterial({ color: '#f0b65e' });
  }
  return {
    stone: worldStoneMat!,
    dark: worldDarkStoneMat!,
    wood: worldWoodMat!,
    iron: worldIronMat!,
    banner: worldBannerMat!,
    ember: worldEmberGlowMat!,
    cyan: worldRuneCyanMat!,
    gold: worldRuneGoldMat!,
  };
}

export function buildRuinedKeep(): THREE.Group {
  const m = ensureWorldStructMats();
  const g = new THREE.Group();
  g.name = 'worldStructure';

  // Deep buried courtyard slab so sloped hills never expose bottom edges
  const base = new THREE.Mesh(new THREE.BoxGeometry(18, 4.5, 16), m.dark);
  base.position.y = -1.6;
  base.receiveShadow = true;
  g.add(base);

  // Main tall corner bastion tower (north-west)
  const tallTower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 18, 8), m.stone);
  tallTower.position.set(-6.5, 8.2, -5.2);
  tallTower.castShadow = true;
  tallTower.receiveShadow = true;
  g.add(tallTower);

  const roofCap = new THREE.Mesh(new THREE.ConeGeometry(4.0, 4.2, 8), m.dark);
  roofCap.position.set(-6.5, 19.0, -5.2);
  g.add(roofCap);

  // Secondary broken corner turret (south-east)
  const lowTower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 11.5, 8), m.stone);
  lowTower.position.set(6.4, 5.2, 4.8);
  lowTower.castShadow = true;
  g.add(lowTower);

  // Curtain walls (one intact, one crumbling)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(13.5, 7.6, 1.8), m.dark);
  backWall.position.set(0, 3.4, -6.2);
  backWall.castShadow = true;
  g.add(backWall);

  const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 10.5), m.stone);
  sideWall.position.set(6.8, 2.7, -0.5);
  sideWall.castShadow = true;
  g.add(sideWall);

  const brokenWall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.4, 1.6), m.stone);
  brokenWall.position.set(-2.5, 1.8, 6.0);
  g.add(brokenWall);

  // Tattered banner + warm glowing beacon crystal atop the ruined gate
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 4.8), m.banner);
  flag.position.set(-3.2, 11.2, -5.2);
  g.add(flag);

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), m.ember);
  beacon.position.set(6.4, 12.2, 4.8);
  g.add(beacon);

  return g;
}

export function buildStoneCircle(): THREE.Group {
  const m = ensureWorldStructMats();
  const g = new THREE.Group();
  g.name = 'worldStructure';

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 9.2, 3.0, 12), m.dark);
  dais.position.y = -1.1;
  dais.receiveShadow = true;
  g.add(dais);

  // Ring of 7 tall leaning monoliths
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const h = 7.4 + (i % 3) * 2.2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(1.65, h, 1.1), i % 2 === 0 ? m.stone : m.dark);
    stone.position.set(Math.cos(ang) * 6.4, h / 2 - 0.5, Math.sin(ang) * 6.4);
    stone.rotation.set((i % 2 === 0 ? 1 : -1) * 0.08, -ang + Math.PI / 2, (i % 3 - 1) * 0.07);
    stone.castShadow = true;
    g.add(stone);
  }

  // Central altar & floating glowing rune crystal
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 1.4, 6), m.stone);
  altar.position.y = 0.8;
  g.add(altar);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), m.cyan);
  crystal.scale.set(0.75, 1.55, 0.75);
  crystal.position.y = 3.6;
  g.add(crystal);

  return g;
}

export function buildBrokenColonnade(): THREE.Group {
  const m = ensureWorldStructMats();
  const g = new THREE.Group();
  g.name = 'worldStructure';

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 3.6, 8.5), m.dark);
  plinth.position.y = -1.2;
  plinth.receiveShadow = true;
  g.add(plinth);

  // 2 rows of tall weathered temple pillars (some broken short)
  const xs = [-7.5, -2.5, 2.5, 7.5];
  xs.forEach((px, i) => {
    const hA = i === 3 ? 6.2 : 11.4;
    const colA = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.96, hA, 8), m.stone);
    colA.position.set(px, hA / 2 + 0.4, -2.4);
    colA.castShadow = true;
    g.add(colA);

    const hB = i === 1 ? 5.0 : 11.4;
    const colB = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.96, hB, 8), m.stone);
    colB.position.set(px, hB / 2 + 0.4, 2.4);
    colB.castShadow = true;
    g.add(colB);
  });

  // Surviving stone lintel roofs spanning intact bays
  const beam1 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.5, 6.2), m.dark);
  beam1.position.set(-2.5, 12.2, 0);
  beam1.castShadow = true;
  g.add(beam1);

  const beam2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.2, 2.0), m.stone);
  beam2.position.set(5.0, 11.9, -2.4);
  g.add(beam2);

  // Glowing golden reliquary orb resting inside the ruined nave
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), m.gold);
  orb.position.set(-2.5, 4.2, 0);
  g.add(orb);

  return g;
}

export function buildWildWatchBeacon(): THREE.Group {
  const m = ensureWorldStructMats();
  const g = new THREE.Group();
  g.name = 'worldStructure';

  // Stone footing sunk deep into sloped terrain
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 4.5, 6), m.dark);
  base.position.y = -0.8;
  base.receiveShadow = true;
  g.add(base);

  // 4 tall timber legs angling up to a blazing signal brazier platform
  const legOffsets: [number, number][] = [
    [-1.9, -1.9],
    [1.9, -1.9],
    [-1.9, 1.9],
    [1.9, 1.9],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 16.5, 5), m.wood);
    leg.position.set(lx * 0.72, 8.2, lz * 0.72);
    leg.rotation.set(lz * 0.04, 0, -lx * 0.04);
    leg.castShadow = true;
    g.add(leg);
  }

  // Timber lookout platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.9, 4.8), m.wood);
  deck.position.y = 15.6;
  deck.castShadow = true;
  g.add(deck);

  // Iron brazier basket with bright glowing flame spire (visible across the sky!)
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.0, 1.2, 8), m.iron);
  bowl.position.y = 16.6;
  g.add(bowl);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.6, 6), m.ember);
  flame.position.y = 18.8;
  g.add(flame);

  // Hanging crimson banner below the deck
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.4), m.banner);
  banner.position.set(0, 12.6, 2.15);
  g.add(banner);

  return g;
}

export function buildGalbatorixCastle(): { group: THREE.Group; crownRing: THREE.Mesh } {
  const g = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#181920', roughness: 0.62, metalness: 0.36 });
  const basaltMat = new THREE.MeshStandardMaterial({ color: '#24252e', roughness: 0.86, metalness: 0.22 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2e38', roughness: 0.44, metalness: 0.78 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#8e1f24', roughness: 0.78, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#c49642', roughness: 0.38, metalness: 0.82 });
  const rubyGlowMat = new THREE.MeshBasicMaterial({ color: '#ff3d47' });
  const emberMat = new THREE.MeshBasicMaterial({ color: '#ff7d3a' });

  // Massive stepped basalt foundation & inner courtyard (deep skirt blends seamlessly into terrain)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(56, 12, 48), basaltMat);
  plinth.position.y = -5.2;
  plinth.receiveShadow = true;
  g.add(plinth);

  const upperCourtyard = new THREE.Mesh(new THREE.BoxGeometry(46, 3.0, 38), obsidianMat);
  upperCourtyard.position.y = 0.6;
  upperCourtyard.receiveShadow = true;
  g.add(upperCourtyard);

  // Grand stone approach ramp facing +Z (toward the arena)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(12, 2.4, 16), basaltMat);
  ramp.position.set(0, -0.3, 28);
  ramp.rotation.x = 0.14;
  ramp.receiveShadow = true;
  g.add(ramp);

  // Outer gothic curtain walls enclosing the castle
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(44, 11.5, 2.8), obsidianMat);
  backWall.position.set(0, 6.2, -18.5);
  backWall.castShadow = true;
  g.add(backWall);

  [-21.5, 21.5].forEach((wx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 10.5, 36), obsidianMat);
    sideWall.position.set(wx, 5.7, -1);
    sideWall.castShadow = true;
    g.add(sideWall);
  });

  // Front curtain walls flanking the open gatehouse
  [-13.5, 13.5].forEach((fx) => {
    const frontSeg = new THREE.Mesh(new THREE.BoxGeometry(15, 10.5, 2.8), obsidianMat);
    frontSeg.position.set(fx, 5.7, 17.5);
    frontSeg.castShadow = true;
    g.add(frontSeg);
  });

  // Battlement merlons along the curtain walls
  for (let mx = -18; mx <= 18; mx += 4.5) {
    const backM = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 1.4), basaltMat);
    backM.position.set(mx, 12.8, -18.5);
    g.add(backM);
    if (Math.abs(mx) > 7) {
      const frontM = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 1.4), basaltMat);
      frontM.position.set(mx, 11.8, 17.5);
      g.add(frontM);
    }
  }

  // Towering gothic gatehouse arch facing +Z with crimson banners & blazing braziers
  [-5.8, 5.8].forEach((gx) => {
    const gateTower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 20.5, 6.2), obsidianMat);
    gateTower.position.set(gx, 10.2, 18.2);
    gateTower.castShadow = true;
    g.add(gateTower);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 9.0, 4), ironMat);
    spire.position.set(gx, 24.8, 18.2);
    spire.rotation.y = Math.PI / 4;
    g.add(spire);

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 8.6), crimsonMat);
    banner.position.set(gx, 12.5, 21.45);
    g.add(banner);

    const brazierBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.7, 1.1, 8), ironMat);
    brazierBowl.position.set(gx * 1.12, 2.8, 22.8);
    g.add(brazierBowl);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), emberMat);
    flame.scale.set(0.8, 1.45, 0.8);
    flame.position.set(gx * 1.12, 4.1, 22.8);
    g.add(flame);
  });

  const gateBridge = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.8, 5.0), basaltMat);
  gateBridge.position.set(0, 14.5, 18.2);
  gateBridge.castShadow = true;
  g.add(gateBridge);

  const gateGlow = new THREE.PointLight('#ff4a3a', 26, 48, 1.4);
  gateGlow.position.set(0, 6.5, 22.0);
  g.add(gateGlow);

  // 4 tall corner bastion towers with spiked roofs & gold trim
  const corners: [number, number][] = [
    [-21.5, -18.5],
    [21.5, -18.5],
    [-21.5, 17.5],
    [21.5, 17.5],
  ];
  for (const [cx, cz] of corners) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.8, 24.5, 8), obsidianMat);
    tower.position.set(cx, 12.0, cz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const band = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.28, 6, 12), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(cx, 22.5, cz);
    g.add(band);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 10.5, 8), ironMat);
    roof.position.set(cx, 29.2, cz);
    roof.castShadow = true;
    g.add(roof);
  }

  // Central soaring Black Throne Keep rising high over the valley
  const keepBase = new THREE.Mesh(new THREE.BoxGeometry(18, 26, 16), obsidianMat);
  keepBase.position.set(0, 14.0, -5.0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  g.add(keepBase);

  // Gothic flying buttresses flanking the keep
  [-10.2, 10.2].forEach((bx) => {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(3.2, 16.5, 9.5), basaltMat);
    buttress.position.set(bx, 9.2, -5.0);
    buttress.castShadow = true;
    g.add(buttress);

    const bannerSide = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 12.0), crimsonMat);
    bannerSide.position.set(bx * 0.72, 17.0, 3.2);
    g.add(bannerSide);
  });

  // Upper royal throne turret
  const upperKeep = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.8, 16, 8), obsidianMat);
  upperKeep.position.set(0, 32.0, -5.0);
  upperKeep.castShadow = true;
  g.add(upperKeep);

  // Crowned iron spire reaching ~52 m skyward
  const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(7.2, 14, 8), ironMat);
  mainSpire.position.set(0, 46.8, -5.0);
  g.add(mainSpire);

  // Rotating golden-crimson crown ring around the Throne Keep peak
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.35, 8, 28), goldMat);
  crownRing.position.set(0, 38.5, -5.0);
  crownRing.rotation.x = Math.PI * 0.45;
  g.add(crownRing);

  // Glowing crimson Eldunarí beacon orb crowning Galbatorix's Castle
  const crownOrb = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 1), rubyGlowMat);
  crownOrb.position.set(0, 55.2, -5.0);
  g.add(crownOrb);

  const keepGlow = new THREE.PointLight('#ff3b4a', 34, 85, 1.3);
  keepGlow.position.set(0, 52.0, -5.0);
  g.add(keepGlow);

  return { group: g, crownRing };
}

export function buildGalbatorixFigure(): { group: THREE.Group; haloRing: THREE.Mesh } {
  const g = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: '#14151b', roughness: 0.35, metalness: 0.78 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: '#6b1318', roughness: 0.82, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e5b34f', roughness: 0.28, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#9c9288', roughness: 0.65 });
  const rubyMat = new THREE.MeshBasicMaterial({ color: '#ff3442' });

  // Towering dark pedestal dais under Galbatorix so dragons spot him immediately in the courtyard
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.7, 8), armorMat);
  dais.position.y = 0.35;
  g.add(dais);

  // Legs / armored greaves (heroic scale ~6.5 m tall so majestic from dragon-eye view)
  [-0.55, 0.55].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.2, 8), armorMat);
    leg.position.set(lx, 1.8, 0);
    leg.castShadow = true;
    g.add(leg);
  });

  // Broad armored torso + glowing crimson heart sigil
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.35, 1.15), armorMat);
  torso.position.y = 3.9;
  torso.castShadow = true;
  g.add(torso);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), rubyMat);
  chestGem.position.set(0, 4.15, 0.62);
  g.add(chestGem);

  // Spiked golden-trimmed pauldrons
  [-1.22, 1.22].forEach((px) => {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), armorMat);
    pauldron.scale.set(1.0, 0.72, 0.9);
    pauldron.position.set(px, 4.82, 0);
    g.add(pauldron);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 6, 12), goldMat);
    rim.position.set(px, 4.82, 0);
    rim.rotation.y = Math.PI / 2;
    g.add(rim);
  });

  // Flowing royal crimson cloak
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.4), cloakMat);
  cloak.position.set(0, 3.0, -0.78);
  cloak.rotation.x = 0.14;
  g.add(cloak);

  // Head + piercing glowing red eyes + jagged golden crown
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), skinMat);
  head.position.y = 5.65;
  g.add(head);

  [-0.2, 0.2].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), rubyMat);
    eye.position.set(ex, 5.72, 0.5);
    g.add(eye);
  });

  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.54, 0.36, 8), goldMat);
  crownBase.position.y = 6.18;
  g.add(crownBase);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 4), goldMat);
    spike.position.set(Math.cos(ang) * 0.52, 6.56, Math.sin(ang) * 0.52);
    g.add(spike);
  }

  // Great blackened greatsword glowing with Eldunarí ruby energy
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.2, 0.34), armorMat);
  sword.position.set(1.65, 3.1, 0.72);
  sword.rotation.z = -0.14;
  g.add(sword);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 0.12), rubyMat);
  edge.position.set(1.72, 3.4, 0.72);
  edge.rotation.z = -0.14;
  g.add(edge);

  // Spectral golden-crimson aura ring floating around him (dragon-sight mark)
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.9, 0.12, 8, 32),
    new THREE.MeshBasicMaterial({ color: '#ff3d47', transparent: true, opacity: 0.78 })
  );
  haloRing.position.y = 4.2;
  haloRing.rotation.x = Math.PI * 0.48;
  g.add(haloRing);

  return { group: g, haloRing };
}

export function buildShruikanRig(): { rig: DragonRig; flameOuter: THREE.Mesh; flameInner: THREE.Mesh; collarRing: THREE.Mesh } {
  const rig = buildDragonRig({
    slot: 'H3',
    name: 'Shrujkan',
    gender: 'male',
    scalePresetId: 'obsidian',
    scaleColor: '#0c0d12',
    armorColor: '#1d2028',
    plasmaColor: '#9ce6ff',
    hornVariant: 2,
    wingArmorVariant: 2,
  });

  // Keep WebGL dynamic light count safe by removing extra per-dragon PointLights
  rig.reactorLight.removeFromParent();
  rig.flameLight.removeFromParent();

  // Deep midnight membranes and blazing icy-pale eyes & core
  rig.membraneMat.color.set('#141721');
  rig.scaleMat.roughness = 0.36;
  rig.scaleMat.metalness = 0.48;
  rig.armorMat.color.set('#232631');
  rig.eyeMat.color.set('#b8f0ff');
  rig.eyeMat.emissive.set('#6dd6ff');
  rig.eyeMat.emissiveIntensity = 3.6;
  rig.plasmaMat.color.set('#9ce6ff');
  rig.plasmaMat.emissive.set('#58c6ff');
  rig.plasmaMat.emissiveIntensity = 2.6;

  // Royal obsidian & crimson-gold dorsal spikes + heavy enslaving neck collar
  const spikeMat = new THREE.MeshStandardMaterial({ color: '#1b1d26', roughness: 0.3, metalness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#b58438', roughness: 0.32, metalness: 0.86 });
  for (let i = 0; i < 6; i++) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45 + (i % 2) * 0.35, 4), spikeMat);
    crest.position.set(0, 1.38, 1.55 - i * 0.62);
    crest.rotation.x = -0.45;
    rig.body.add(crest);
  }

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 20), goldMat);
  collarRing.position.set(0, 0.52, 0.55);
  collarRing.rotation.x = Math.PI * 0.35;
  rig.neckPivot.add(collarRing);

  const collarGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: '#ff3d47' })
  );
  collarGem.position.set(0, -0.42, 0.88);
  collarRing.add(collarGem);

  // Colossal scale dwarfing player dragons
  rig.root.scale.setScalar(2.15);

  const coneOuterGeo = new THREE.ConeGeometry(1, 1, 14, 1, true);
  coneOuterGeo.translate(0, -0.5, 0);
  coneOuterGeo.rotateX(-Math.PI / 2);
  const flameOuter = new THREE.Mesh(
    coneOuterGeo,
    new THREE.MeshBasicMaterial({
      color: '#5ecbff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  rig.muzzleSocket.add(flameOuter);

  const coneInnerGeo = new THREE.ConeGeometry(0.45, 0.92, 12, 1, true);
  coneInnerGeo.translate(0, -0.46, 0);
  coneInnerGeo.rotateX(-Math.PI / 2);
  const flameInner = new THREE.Mesh(
    coneInnerGeo,
    new THREE.MeshBasicMaterial({
      color: '#eefaff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  rig.muzzleSocket.add(flameInner);

  return { rig, flameOuter, flameInner, collarRing };
}

export interface GreatEnemyTowerRig {
  group: THREE.Group;
  beaconBeam: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  altarRing: THREE.Mesh;
  altarRingMat: THREE.MeshBasicMaterial;
  gateGlowMat: THREE.MeshBasicMaterial;
  brazierFlames: THREE.Mesh[];
}

/** Monumental enterable Great Dark Tower (~82 m tall) with an open 12m×13m front archway (+Z local) and spacious combat hall inside. */
export function buildGreatEnemyTower(): GreatEnemyTowerRig {
  const group = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: '#181a20',
    roughness: 0.84,
    metalness: 0.28,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#2e3139',
    roughness: 0.56,
    metalness: 0.62,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#242228',
    roughness: 0.9,
    metalness: 0.14,
  });
  const gateGlowMat = new THREE.MeshBasicMaterial({
    color: '#e63d3d',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const slitMat = new THREE.MeshBasicMaterial({
    color: '#ff4f3a',
  });

  // Grand stone plinth / interior walkable floor (42 x 42 m, top surface at local y = 0.6)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(44, 1.2, 44), floorMat);
  plinth.position.y = 0;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Entry stairs facing +Z leading smoothly up to floor y = 0.6
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(16, 0.22, 1.8), floorMat);
    step.position.set(0, -0.3 + i * 0.24, 24.5 - i * 1.4);
    step.receiveShadow = true;
    group.add(step);
  }

  // Interior hall walls (thick obsidian slabs, open wide front gateway lx in [-6.8, +6.8], wall height = 22m)
  const wallH = 22;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(42, wallH, 2.8), obsidianMat);
  backWall.position.set(0, wallH / 2, -19.8);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, wallH, 42), obsidianMat);
  leftWall.position.set(-19.8, wallH / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, wallH, 42), obsidianMat);
  rightWall.position.set(19.8, wallH / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Front wall split around wide open gateway (13.6 m wide, 14 m tall clearance!)
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(14.2, wallH, 2.8), obsidianMat);
  frontLeft.position.set(-13.9, wallH / 2, 19.8);
  frontLeft.castShadow = true;
  frontLeft.receiveShadow = true;
  group.add(frontLeft);

  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(14.2, wallH, 2.8), obsidianMat);
  frontRight.position.set(13.9, wallH / 2, 19.8);
  frontRight.castShadow = true;
  frontRight.receiveShadow = true;
  group.add(frontRight);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(15.6, 8.2, 3.6), obsidianMat);
  lintel.position.set(0, 18.0, 19.8);
  lintel.castShadow = true;
  group.add(lintel);

  // Ornate gateway pilasters & crimson arch frame so the entrance reads unmistakably from far away
  for (const sx of [-7.2, 7.2]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(2.2, 16, 4.4), ironMat);
    pilaster.position.set(sx, 8, 20.6);
    pilaster.castShadow = true;
    group.add(pilaster);
  }
  const archBar = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.9, 0.6), gateGlowMat);
  archBar.position.set(0, 13.7, 21.8);
  group.add(archBar);
  for (const sx of [-6.9, 6.9]) {
    const sideGlow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 13.2, 0.5), gateGlowMat);
    sideGlow.position.set(sx, 7.0, 21.8);
    group.add(sideGlow);
  }

  // Towering upper spire stages (soars to ~82 m above ground!)
  const midStage = new THREE.Mesh(new THREE.CylinderGeometry(16, 20, 24, 8), obsidianMat);
  midStage.position.y = 33;
  midStage.castShadow = true;
  group.add(midStage);

  const upperStage = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 14.5, 22, 8), obsidianMat);
  upperStage.position.y = 55;
  upperStage.castShadow = true;
  group.add(upperStage);

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(10.6, 1.15, 8, 8), ironMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 66;
  group.add(crownRing);

  // 8 jagged obsidian crown spires & 4 corner buttress turrets
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.3, 18, 5), obsidianMat);
    spire.position.set(Math.cos(ang) * 10.6, 74, Math.sin(ang) * 10.6);
    spire.castShadow = true;
    group.add(spire);
  }

  for (const [cx, cz] of [
    [-20.4, -20.4],
    [20.4, -20.4],
    [-20.4, 20.4],
    [20.4, 20.4],
  ]) {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 34, 6), ironMat);
    turret.position.set(cx, 17, cz);
    turret.castShadow = true;
    group.add(turret);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.0, 9.5, 6), obsidianMat);
    cap.position.set(cx, 38.5, cz);
    group.add(cap);
  }

  // Glowing crimson vertical window slits around the upper spire
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10, 0.5), slitMat);
    slit.position.set(Math.cos(ang) * 17.6, 33, Math.sin(ang) * 17.6);
    slit.rotation.y = -ang + Math.PI / 2;
    group.add(slit);
  }

  // Interior pillars & fiery braziers framing the combat hall
  const brazierFlames: THREE.Mesh[] = [];
  const pillarCoords: [number, number][] = [
    [-11.5, 11],
    [11.5, 11],
    [-11.5, 0],
    [11.5, 0],
    [-11.5, -11],
    [11.5, -11],
  ];
  for (const [px, pz] of pillarCoords) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 21.5, 6), ironMat);
    pillar.position.set(px, 11, pz);
    pillar.castShadow = true;
    group.add(pillar);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 0.6, 6), ironMat);
    bowl.position.set(px > 0 ? px - 2.1 : px + 2.1, 1.6, pz);
    group.add(bowl);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.35, 6),
      new THREE.MeshBasicMaterial({ color: '#ff5d2e', transparent: true, opacity: 0.9 })
    );
    flame.position.set(px > 0 ? px - 2.1 : px + 2.1, 2.5, pz);
    group.add(flame);
    brazierFlames.push(flame);
  }

  // Entrance exterior flaming braziers
  for (const sx of [-9.2, 9.2]) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 3.2, 6), ironMat);
    ped.position.set(sx, 1.6, 25.0);
    group.add(ped);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 2.4, 6),
      new THREE.MeshBasicMaterial({ color: '#ff4824', transparent: true, opacity: 0.92 })
    );
    flame.position.set(sx, 4.3, 25.0);
    group.add(flame);
    brazierFlames.push(flame);
  }

  // Central Boss Altar at the back of the interior hall
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.6, 1.0, 8), ironMat);
  altar.position.set(0, 1.0, -10.5);
  altar.receiveShadow = true;
  group.add(altar);

  const altarRingMat = new THREE.MeshBasicMaterial({
    color: '#ff3b3b',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  const altarRing = new THREE.Mesh(new THREE.RingGeometry(4.9, 5.7, 32), altarRingMat);
  altarRing.rotation.x = -Math.PI / 2;
  altarRing.position.set(0, 0.72, -10.5);
  group.add(altarRing);

  // Subtle warm interior light so combat inside the tower is crisp and readable
  const hallLight = new THREE.PointLight('#ff6d42', 4.5, 58, 1.2);
  hallLight.position.set(0, 13, 0);
  group.add(hallLight);

  // Tall skyward beacon beam visible across the world (turns gold when tower is cleared)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#ff3d3d',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beaconBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.8, 145, 10, 1, true), beaconMat);
  beaconBeam.position.set(0, 96, 0);
  group.add(beaconBeam);

  return { group, beaconBeam, beaconMat, altarRing, altarRingMat, gateGlowMat, brazierFlames };
}

/** Towering Dark Commander boss standing inside the Great Enemy Tower. */
export function buildDarkBossMesh(): { group: THREE.Group; blade: THREE.Mesh; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({
    color: '#17161c',
    roughness: 0.42,
    metalness: 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#8f2424',
    roughness: 0.48,
    metalness: 0.55,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff3a2d' });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.85), armorMat);
  legs.position.y = 0.75;
  group.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 1.1), armorMat);
  torso.position.y = 2.45;
  torso.castShadow = true;
  group.add(torso);

  for (const sx of [-1.25, 1.25]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 6), trimMat);
    pauldron.position.set(sx, 3.1, 0);
    group.add(pauldron);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.55), armorMat);
    arm.position.set(sx, 2.25, 0.12);
    group.add(arm);
  }

  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.95), armorMat);
  helm.position.y = 3.9;
  group.add(helm);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.12), eyeMat);
  visor.position.set(0, 3.92, 0.49);
  group.add(visor);

  for (const sx of [-0.45, 0.45]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.15, 5), trimMat);
    horn.position.set(sx, 4.7, -0.05);
    horn.rotation.z = sx < 0 ? 0.35 : -0.35;
    group.add(horn);
  }

  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.8, 0.14),
    new THREE.MeshStandardMaterial({ color: '#451316', roughness: 0.9, side: THREE.DoubleSide })
  );
  cape.position.set(0, 2.0, -0.68);
  cape.rotation.x = 0.16;
  group.add(cape);

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 3.6, 0.48),
    new THREE.MeshBasicMaterial({ color: '#ff4e33' })
  );
  blade.position.set(1.38, 2.65, 1.05);
  blade.rotation.x = 0.42;
  group.add(blade);

  return { group, blade, eyeMat };
}

/** Pale bone Skeleton Guard with ribcage, skull, shield, and iron blade. */
export function buildSkeletonMesh(): { group: THREE.Group; blade: THREE.Mesh; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({ color: '#ddd4c2', roughness: 0.78, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#393230', roughness: 0.65, metalness: 0.55 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff8a3a' });

  for (const sx of [-0.26, 0.26]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 1.0, 5), boneMat);
    leg.position.set(sx, 0.5, 0);
    group.add(leg);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.9, 5), boneMat);
  spine.position.y = 1.4;
  group.add(spine);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28 - i * 0.02, 0.045, 5, 10), boneMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(0, 1.28 + i * 0.2, 0);
    group.add(rib);
  }
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), boneMat);
  skull.position.y = 2.15;
  group.add(skull);
  for (const sx of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), eyeMat);
    eye.position.set(sx, 2.18, 0.28);
    group.add(eye);
  }
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 8), darkMat);
  shield.rotation.x = Math.PI / 2;
  shield.position.set(-0.56, 1.45, 0.28);
  group.add(shield);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.45, 0.18), new THREE.MeshBasicMaterial({ color: '#e6b86a' }));
  blade.position.set(0.58, 1.75, 0.42);
  blade.rotation.x = 0.4;
  group.add(blade);

  return { group, blade, eyeMat };
}

/** Fast prowling Ash Hound with glowing ember spine & jaws. */
export function buildAshHoundMesh(): { group: THREE.Group; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const hideMat = new THREE.MeshStandardMaterial({ color: '#2b2424', roughness: 0.9, metalness: 0.1 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff5126' });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 1.75), hideMat);
  body.position.set(0, 0.85, 0);
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.78), hideMat);
  head.position.set(0, 1.18, 1.05);
  group.add(head);

  for (const sx of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 5), eyeMat);
    eye.position.set(sx, 1.28, 1.42);
    group.add(eye);
  }
  for (let i = 0; i < 4; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 4), eyeMat);
    spine.position.set(0, 1.36, -0.55 + i * 0.38);
    group.add(spine);
  }
  for (const [lx, lz] of [
    [-0.32, 0.62],
    [0.32, 0.62],
    [-0.32, -0.62],
    [0.32, -0.62],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.2), hideMat);
    leg.position.set(lx, 0.34, lz);
    group.add(leg);
  }
  return { group, eyeMat };
}

/** Eight-legged venomous Crystal Spider with glowing emerald spines. */
export function buildCrystalSpiderMesh(): { group: THREE.Group; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#1b2421', roughness: 0.62, metalness: 0.35 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#5eff9c' });

  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 7), bodyMat);
  abdomen.scale.set(1.0, 0.78, 1.25);
  abdomen.position.set(0, 0.92, -0.52);
  group.add(abdomen);

  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), bodyMat);
  thorax.position.set(0, 0.8, 0.55);
  group.add(thorax);

  for (let i = 0; i < 3; i++) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), eyeMat);
    crystal.position.set((i - 1) * 0.36, 1.55, -0.52 + (i === 1 ? -0.15 : 0.15));
    group.add(crystal);
  }
  for (const sx of [-0.22, 0, 0.22]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 5, 5), eyeMat);
    eye.position.set(sx, 0.95, 1.06);
    group.add(eye);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.14), bodyMat);
      leg.position.set(side * 0.92, 0.52, -0.55 + i * 0.38);
      leg.rotation.z = side * -0.45;
      group.add(leg);
    }
  }
  return { group, eyeMat };
}

/** Towering Rocky Golem with glowing core crystal and heavy fists. */
export function buildGolemMesh(rockHex: string, glowHex: string): { group: THREE.Group; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: rockHex, roughness: 0.92, metalness: 0.12 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: glowHex });

  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), stoneMat);
  torso.position.y = 2.05;
  torso.scale.set(1.15, 1.1, 0.85);
  torso.castShadow = true;
  group.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), eyeMat);
  core.position.set(0, 2.05, 0.95);
  group.add(core);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.72), stoneMat);
  head.position.set(0, 3.25, 0.18);
  group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.1), eyeMat);
  visor.position.set(0, 3.28, 0.55);
  group.add(visor);

  for (const sx of [-1.45, 1.45]) {
    const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), stoneMat);
    fist.position.set(sx, 1.35, 0.45);
    group.add(fist);
  }
  for (const sx of [-0.55, 0.55]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.15, 0.72), stoneMat);
    leg.position.set(sx, 0.58, 0);
    group.add(leg);
  }
  return { group, eyeMat };
}

/** Hovering spectral Wraith with tattered hood and orbiting soul glow. */
export function buildWraithMesh(glowHex: string): { group: THREE.Group; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const cloakMat = new THREE.MeshStandardMaterial({
    color: '#181c26',
    roughness: 0.88,
    metalness: 0.18,
    transparent: true,
    opacity: 0.92,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: glowHex });

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.8, 7), cloakMat);
  body.position.y = 1.9;
  group.add(body);

  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 7), cloakMat);
  hood.position.set(0, 3.15, 0.08);
  group.add(hood);

  for (const sx of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 5), eyeMat);
    eye.position.set(sx, 3.18, 0.49);
    group.add(eye);
  }
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), eyeMat);
  orb.position.set(0.85, 2.3, 0.65);
  group.add(orb);

  return { group, eyeMat };
}

/** Hulking Frost Troll armed with a jagged ice club. */
export function buildFrostTrollMesh(): { group: THREE.Group; blade: THREE.Mesh; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: '#5c7f99', roughness: 0.78, metalness: 0.12 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#9ee8ff' });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.95, 1.15), skinMat);
  torso.position.y = 2.15;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.85), skinMat);
  head.position.set(0, 3.4, 0.18);
  group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.1), eyeMat);
  visor.position.set(0, 3.46, 0.61);
  group.add(visor);

  for (const sx of [-0.55, 0.55]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.25, 0.68), skinMat);
    leg.position.set(sx, 0.62, 0);
    group.add(leg);
  }
  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 2.8, 5),
    new THREE.MeshBasicMaterial({ color: '#a6ecff' })
  );
  blade.position.set(1.22, 2.15, 0.85);
  blade.rotation.x = 0.5;
  group.add(blade);

  return { group, blade, eyeMat };
}

/** Winged Rune Gargoyle guarding icy and obsidian halls. */
export function buildGargoyleMesh(glowHex: string): { group: THREE.Group; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#3b4250', roughness: 0.68, metalness: 0.45 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: glowHex });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.72), stoneMat);
  body.position.y = 1.9;
  group.add(body);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), stoneMat);
  head.position.set(0, 2.85, 0.25);
  group.add(head);

  for (const sx of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 5), eyeMat);
    eye.position.set(sx, 2.88, 0.66);
    group.add(eye);
  }
  for (const sx of [-1.05, 1.05]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.95, 0.12), stoneMat);
    wing.position.set(sx, 2.45, -0.35);
    wing.rotation.z = sx < 0 ? 0.42 : -0.42;
    group.add(wing);
  }
  return { group, eyeMat };
}

/** Towering horned Fire Demon guarding the Boss Throne Room. */
export function buildFireDemonMesh(): { group: THREE.Group; blade: THREE.Mesh; eyeMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const hideMat = new THREE.MeshStandardMaterial({ color: '#451518', roughness: 0.65, metalness: 0.28 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff9026' });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.85, 0.95), hideMat);
  torso.position.y = 2.25;
  torso.castShadow = true;
  group.add(torso);

  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), eyeMat);
  chestCore.position.set(0, 2.3, 0.52);
  group.add(chestCore);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.76), hideMat);
  head.position.y = 3.55;
  group.add(head);

  for (const sx of [-0.42, 0.42]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 5), eyeMat);
    horn.position.set(sx, 4.25, -0.05);
    horn.rotation.z = sx < 0 ? 0.38 : -0.38;
    group.add(horn);
  }
  for (const sx of [-1.25, 1.25]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.14), hideMat);
    wing.position.set(sx, 2.9, -0.52);
    wing.rotation.z = sx < 0 ? 0.35 : -0.35;
    group.add(wing);
  }
  for (const sx of [-0.45, 0.45]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.32, 0.55), hideMat);
    leg.position.set(sx, 0.66, 0);
    group.add(leg);
  }
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.85, 0.34),
    new THREE.MeshBasicMaterial({ color: '#ff5d2e' })
  );
  blade.position.set(1.18, 2.45, 0.85);
  blade.rotation.x = 0.45;
  group.add(blade);

  return { group, blade, eyeMat };
}

export interface TowerChamberRig {
  group: THREE.Group;
  flames: THREE.Mesh[];
  forwardDoorGlow: THREE.MeshBasicMaterial | null;
  forwardDoorSeal: THREE.Mesh | null;
  backDoorGlow: THREE.MeshBasicMaterial;
}

/** Builds one of 4 completely distinct 52×52m enclosed Great Tower interior chambers with glowing doors & unique props. */
export function buildTowerChamber(roomIndex: 0 | 1 | 2 | 3): TowerChamberRig {
  const group = new THREE.Group();
  const themes = [
    { wall: '#2a2220', floor: '#352a26', accent: '#ff7136', light: '#ff8a4d', pillar: '#3f312c', glow: '#ff8a3a' }, // Ash & Bone
    { wall: '#162420', floor: '#1d2d28', accent: '#48e68f', light: '#54f09a', pillar: '#213630', glow: '#48e68f' }, // Poison Crystals
    { wall: '#182433', floor: '#283d54', accent: '#75d6ff', light: '#80dcff', pillar: '#2f4966', glow: '#75d6ff' }, // Ice & Runes
    { wall: '#241418', floor: '#1c1518', accent: '#ff3b30', light: '#ff6438', pillar: '#381e22', glow: '#e6b86a' }, // Boss Throne
  ];
  const th = themes[roomIndex];
  const wallMat = new THREE.MeshStandardMaterial({ color: th.wall, roughness: 0.86, metalness: 0.22 });
  const floorMat = new THREE.MeshStandardMaterial({ color: th.floor, roughness: 0.82, metalness: 0.16 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: th.pillar, roughness: 0.72, metalness: 0.35 });
  const accentMat = new THREE.MeshBasicMaterial({ color: th.accent });

  // Massive walkable stone floor (54 x 54 m, top surface at local y = 0)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(54, 1.4, 54), floorMat);
  floor.position.y = -0.7;
  floor.receiveShadow = true;
  group.add(floor);

  // Enclosed ceiling so sky never leaks into the dungeon room
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(56, 1.6, 56), wallMat);
  ceiling.position.y = 18.8;
  group.add(ceiling);

  // 4 thick enclosed chamber walls
  const wallH = 19;
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(56, wallH, 2.2), wallMat);
  northWall.position.set(0, wallH / 2, -26.2);
  group.add(northWall);
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(56, wallH, 2.2), wallMat);
  southWall.position.set(0, wallH / 2, 26.2);
  group.add(southWall);
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, wallH, 56), wallMat);
  westWall.position.set(-26.2, wallH / 2, 0);
  group.add(westWall);
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, wallH, 56), wallMat);
  eastWall.position.set(26.2, wallH / 2, 0);
  group.add(eastWall);

  // Room-specific lighting
  const mainLight = new THREE.PointLight(th.light, 7.2, 85, 1.0);
  mainLight.position.set(0, 14, 0);
  group.add(mainLight);
  const entryLight = new THREE.PointLight(th.accent, 3.4, 42, 1.1);
  entryLight.position.set(0, 8, 19);
  group.add(entryLight);
  const backLight = new THREE.PointLight(th.accent, 3.4, 42, 1.1);
  backLight.position.set(0, 8, -19);
  group.add(backLight);

  // Colonnade pillars & room-themed props
  const flames: THREE.Mesh[] = [];
  for (const [px, pz] of [
    [-14, 14],
    [14, 14],
    [-14, 0],
    [14, 0],
    [-14, -14],
    [14, -14],
  ]) {
    const col = new THREE.Mesh(
      roomIndex === 2
        ? new THREE.CylinderGeometry(1.1, 1.4, 18.2, 6)
        : new THREE.BoxGeometry(2.4, 18.2, 2.4),
      pillarMat
    );
    col.position.set(px, 9.1, pz);
    group.add(col);

    const flame = new THREE.Mesh(
      roomIndex === 1 || roomIndex === 2 ? new THREE.OctahedronGeometry(0.75, 0) : new THREE.ConeGeometry(0.65, 1.7, 6),
      accentMat
    );
    flame.position.set(px > 0 ? px - 2.3 : px + 2.3, roomIndex === 1 ? 2.4 : 2.8, pz);
    group.add(flame);
    flames.push(flame);
  }

  // Unique central & corner landmarks per room
  if (roomIndex === 0) {
    // Bone piles & ash carpet runner
    const runner = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 48), new THREE.MeshStandardMaterial({ color: '#6b221e', roughness: 0.9 }));
    runner.position.y = 0.04;
    group.add(runner);
    for (const [bx, bz] of [
      [-19, -8],
      [19, -10],
      [-18, 9],
      [18, 8],
    ]) {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), new THREE.MeshStandardMaterial({ color: '#bfb6a6', roughness: 0.9 }));
      mound.scale.set(1.4, 0.55, 1.2);
      mound.position.set(bx, 0.35, bz);
      group.add(mound);
    }
  } else if (roomIndex === 1) {
    // Glowing giant emerald crystal clusters
    for (const [cx, cz, h] of [
      [-20, -18, 5.8],
      [20, -16, 6.4],
      [-20, 6, 4.6],
      [20, 10, 5.2],
    ]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(1.2, h, 5), new THREE.MeshStandardMaterial({ color: '#2dc97a', emissive: '#1e9e5c', emissiveIntensity: 1.6 }));
      sp.position.set(cx, h / 2, cz);
      group.add(sp);
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(7.2, 24), new THREE.MeshBasicMaterial({ color: '#26b868', transparent: true, opacity: 0.25 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.06;
    group.add(pool);
  } else if (roomIndex === 2) {
    // Glacial frost ring & rune obelisks
    const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.6, 32), new THREE.MeshBasicMaterial({ color: '#8ae0ff', side: THREE.DoubleSide, transparent: true, opacity: 0.5 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);
    for (const [ox, oz] of [
      [-20, -6],
      [20, -6],
      [-20, 12],
      [20, 12],
    ]) {
      const ice = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), new THREE.MeshStandardMaterial({ color: '#7cc7e8', emissive: '#2f82b8', emissiveIntensity: 1.1, roughness: 0.15 }));
      ice.scale.set(0.8, 2.2, 0.8);
      ice.position.set(ox, 2.8, oz);
      group.add(ice);
    }
  } else {
    // Final Boss Throne Room: lava troughs & raised obsidian altar at north end
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 1.1, 8), pillarMat);
    altar.position.set(0, 0.55, -13.5);
    group.add(altar);
    const altarRing = new THREE.Mesh(new THREE.RingGeometry(5.8, 6.7, 32), new THREE.MeshBasicMaterial({ color: '#ff3b30', side: THREE.DoubleSide, transparent: true, opacity: 0.72 }));
    altarRing.rotation.x = -Math.PI / 2;
    altarRing.position.set(0, 0.14, -13.5);
    group.add(altarRing);
    for (const sx of [-19.5, 19.5]) {
      const trough = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 46), new THREE.MeshBasicMaterial({ color: '#ff4e24' }));
      trough.position.set(sx, 0.06, 0);
      group.add(trough);
    }
  }

  // Return / Back doorway at local +Z (z = +24.8)
  const backDoorGlow = new THREE.MeshBasicMaterial({ color: '#e6b86a', transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(8.2, 9.2, 0.9), pillarMat);
  backFrame.position.set(0, 4.6, 25.1);
  group.add(backFrame);
  const backPortal = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 7.6), backDoorGlow);
  backPortal.position.set(0, 3.8, 24.55);
  group.add(backPortal);

  // Forward doorway at local -Z (z = -24.8) for rooms 0, 1, 2
  let forwardDoorGlow: THREE.MeshBasicMaterial | null = null;
  let forwardDoorSeal: THREE.Mesh | null = null;
  if (roomIndex < 3) {
    forwardDoorGlow = new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const fwdFrame = new THREE.Mesh(new THREE.BoxGeometry(8.8, 9.8, 0.9), pillarMat);
    fwdFrame.position.set(0, 4.9, -25.1);
    group.add(fwdFrame);
    const fwdPortal = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 8.0), forwardDoorGlow);
    fwdPortal.position.set(0, 4.0, -24.55);
    group.add(fwdPortal);

    // Runic seal barrier displayed while current floor still has alive monsters
    const sealGroup = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 8.2),
      new THREE.MeshBasicMaterial({
        color: '#ff2b2b',
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sealGroup.position.set(0, 4.1, -24.3);
    const barMat = new THREE.MeshBasicMaterial({ color: '#ff6040' });
    for (const yOff of [-2.2, 0, 2.2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.24, 0.22), barMat);
      bar.position.set(0, yOff, 0);
      sealGroup.add(bar);
    }
    group.add(sealGroup);
    forwardDoorSeal = sealGroup;
  }

  return { group, flames, forwardDoorGlow, forwardDoorSeal, backDoorGlow };
}



