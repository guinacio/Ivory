import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  Color,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
} from 'three';
import { randomSource, type Dice, type Seed } from '../engine/index.ts';
import { CLUB } from '../theme/club.ts';
import { dieGeometry, trayGeometry } from './geometry.ts';
import { TRAY, loosePose, scatter, trayPose, type LoosePlace } from './layout.ts';
import { clothTexture, dieTextures, woodTexture } from './materials.ts';
import { trayOrder } from './order.ts';
import type { Pose } from './pose.ts';
import { planThrow } from './throw.ts';
import type { DiceStage, DiceView, DieAnchor, Rect, StageEvents } from './types.ts';

const CAMERA = new Vector3(0, 8.2, 6.1);
const TARGET = new Vector3(0, 0, 0.15);
const SLIDE_SECONDS = 0.26;
const FADE_SECONDS = 0.18;
const WAITING_FACES: Dice = [5, 1, 3, 6, 2];
const FIRST_PLACES: Seed = [3, 1, 4, 1];

interface Motion {
  seconds: number;
  /** Called every frame with the time since the start. */
  step(time: number): void;
  resolve(): void;
}

const newPose = (): Pose => ({ position: new Vector3(), rotation: new Quaternion() });

/** Throws if WebGL is missing. */
export function createStage(canvas: HTMLCanvasElement, events: StageEvents): DiceStage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = CLUB.light.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(0x03100b);
  const camera = new PerspectiveCamera(40, 1, 1, 60);
  camera.position.copy(CAMERA);
  camera.lookAt(TARGET);

  // Light: one lamp over the table, a little cool light from the room.
  const lamp = new SpotLight(CLUB.light.lamp, CLUB.light.lampPower, 0, 0.52, 1, 2);
  lamp.position.set(...CLUB.light.lampFrom);
  lamp.target.position.set(0, 0, 0.1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 4;
  lamp.shadow.camera.far = 20;
  lamp.shadow.radius = 6;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  scene.add(lamp, lamp.target);
  scene.add(new HemisphereLight(CLUB.light.sky, CLUB.light.ground, CLUB.light.skyPower));
  const reflections = roomReflections(renderer);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.22;

  const cloth = clothTexture();
  cloth.repeat.set(9, 9);
  const table = new Mesh(
    new PlaneGeometry(40, 40),
    new MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: 1.2, roughness: 1, envMapIntensity: 0.2 }),
  );
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;

  const wood = woodTexture();
  wood.repeat.set(0.13, 0.28);
  wood.offset.set(0.5, 0.5);
  const tray = new Mesh(trayGeometry(), new MeshPhysicalMaterial({ map: wood, roughness: 0.42, clearcoat: 0.15, clearcoatRoughness: 0.3 }));
  tray.position.z = TRAY.z;
  tray.castShadow = tray.receiveShadow = true;
  const felt = new Mesh(
    new PlaneGeometry(TRAY.innerX * 2 + 0.1, TRAY.innerZ * 2 + 0.1),
    new MeshStandardMaterial({ color: CLUB.felt, bumpMap: cloth, bumpScale: 1, roughness: 1, envMapIntensity: 0.2 }),
  );
  felt.rotation.x = -Math.PI / 2;
  felt.position.set(0, TRAY.floor, TRAY.z);
  felt.receiveShadow = true;
  scene.add(table, tray, felt);

  const shape = dieGeometry();
  const textures = dieTextures();
  const dice = WAITING_FACES.map(() => {
    const material = new MeshPhysicalMaterial({
      ...textures,
      roughness: CLUB.die.roughness,
      specularIntensity: 0.6,
      emissive: CLUB.die.glow,
      emissiveMap: textures.map,
      emissiveIntensity: 0.35,
    });
    const mesh = new Mesh(shape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });

  let places: LoosePlace[] = scatter(randomSource(FIRST_PLACES));
  let shown: Dice = WAITING_FACES;
  let resting: Pose[] = [];
  let motion: Motion | null = null;
  let motionStart = 0;
  let frame = 0;
  let reduced = false;
  let disposed = false;
  let size = { width: 1, height: 1 };

  const draw = () => {
    if (!disposed) renderer.render(scene, camera);
  };

  const tick = (now: number) => {
    frame = 0;
    if (!motion) return;
    const time = (now - motionStart) / 1000;
    if (time >= motion.seconds) return endMotion();
    motion.step(Math.max(0, time));
    draw();
    frame = requestAnimationFrame(tick);
  };

  function endMotion() {
    const ending = motion;
    motion = null;
    cancelAnimationFrame(frame);
    if (!ending) return;
    settle();
    ending.resolve();
  }

  function run(seconds: number, step: Motion['step']): Promise<void> {
    endMotion();
    return new Promise((resolve) => {
      motion = { seconds, step, resolve };
      motionStart = performance.now();
      frame = requestAnimationFrame(tick);
    });
  }

  function apply(die: number, pose: Pose) {
    dice[die]!.position.copy(pose.position);
    dice[die]!.quaternion.copy(pose.rotation);
  }

  function fade(die: number, opacity: number) {
    const mesh = dice[die]!;
    mesh.material.transparent = opacity < 1;
    mesh.material.opacity = opacity;
    mesh.castShadow = opacity > 0.6;
  }

  function settle() {
    resting.forEach((pose, die) => {
      apply(die, pose);
      fade(die, 1);
    });
    draw();
  }

  /** Works out where every die belongs, without moving anything. */
  function plan(view: DiceView | null) {
    if (view) shown = view.dice;
    const inTray = trayOrder(shown, view?.holds);
    resting = shown.map((value, die) => {
      const place = inTray.indexOf(die);
      return place >= 0 ? trayPose(value, place) : loosePose(value, places[die]!);
    });
  }

  function fadeTo(moving: number[]): Promise<void> {
    let swapped = false;
    return run(FADE_SECONDS * 2, (time) => {
      if (time >= FADE_SECONDS && !swapped) {
        swapped = true;
        moving.forEach((die) => apply(die, resting[die]!));
      }
      moving.forEach((die) => fade(die, Math.abs(time / FADE_SECONDS - 1)));
    });
  }

  canvas.addEventListener('webglcontextlost', () => {
    if (disposed) return;
    endMotion();
    events.onLost();
  });

  plan(null);
  settle();

  return {
    resize(width, height, safe) {
      size = { width, height };
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      frameTable(camera, width, height, safe);
      draw();
    },
    place(view) {
      endMotion();
      plan(view);
      settle();
    },
    async throwDice(view, seed) {
      endMotion();
      const random = randomSource(seed);
      const moving = view.dice.map((_, die) => die).filter((die) => !view.holds[die]);
      places = scatter(random);
      // Held dice keep a place too, so nothing lands where they will return.
      plan(view);
      if (reduced) return fadeTo(moving);

      const from = dice.map((mesh) => ({ position: mesh.position.clone(), rotation: mesh.quaternion.clone() }));
      const paths = planThrow(
        moving.map((die) => ({ value: view.dice[die]!, place: places[die]! })),
        random,
      );
      const lift = 0.3;
      const pose = newPose();
      const waiting = paths.flatMap((path) => path.knocks).sort((a, b) => a.at - b.at);
      const total = lift + Math.max(...paths.map((path) => path.duration));
      return run(total, (time) => {
        moving.forEach((die, i) => {
          const path = paths[i]!;
          if (time < lift) {
            const u = time / lift;
            const start = from[die]!;
            pose.position.lerpVectors(start.position, path.start, u * u);
            pose.position.y += Math.sin(u * Math.PI) * 0.8;
            pose.rotation.copy(start.rotation);
          } else {
            path.poseAt(Math.max(time - lift, path.delay), pose);
          }
          apply(die, pose);
        });
        while (waiting.length && time - lift >= waiting[0]!.at) events.onKnock(waiting.shift()!.strength);
      });
    },
    arrange(view) {
      endMotion();
      const from = dice.map((mesh) => ({ position: mesh.position.clone(), rotation: mesh.quaternion.clone() }));
      plan(view);
      const moving = resting.map((_, die) => die).filter((die) => from[die]!.position.distanceTo(resting[die]!.position) > 0.01);
      if (moving.length === 0 || reduced) {
        settle();
        return Promise.resolve();
      }
      const pose = newPose();
      return run(SLIDE_SECONDS, (time) => {
        const u = time / SLIDE_SECONDS;
        const eased = u * u * (3 - 2 * u);
        for (const die of moving) {
          pose.position.lerpVectors(from[die]!.position, resting[die]!.position, eased);
          pose.position.y += Math.sin(u * Math.PI) * 0.7;
          pose.rotation.slerpQuaternions(from[die]!.rotation, resting[die]!.rotation, eased);
          apply(die, pose);
        }
      });
    },
    finish: endMotion,
    setReducedMotion(value) {
      reduced = value;
      if (reduced) endMotion();
    },
    anchors: () => resting.map((pose) => anchorFor(camera, pose, size)),
    dispose() {
      disposed = true;
      motion?.resolve();
      motion = null;
      cancelAnimationFrame(frame);
      scene.traverse((item) => {
        if (item instanceof Mesh) {
          item.geometry.dispose();
          (item.material as MeshStandardMaterial).dispose();
        }
      });
      [cloth, wood, ...Object.values(textures)].forEach((texture) => texture.dispose());
      lamp.shadow.map?.dispose();
      reflections.dispose();
      renderer.dispose();
    },
  };
}

/**
 * A dark room with one bright panel, so the dice have something to reflect.
 * The panel is low on the left, where the top of a resting die does not mirror it.
 */
function roomReflections(renderer: WebGLRenderer) {
  const room = new Scene();
  const walls = new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: 0x2a2b27, side: BackSide }));
  const panel = new Mesh(new PlaneGeometry(7, 4), new MeshBasicMaterial({ color: new Color(14, 12, 9) }));
  panel.position.set(-8, 8, -0.5);
  panel.lookAt(0, 0, 0);
  room.add(walls, panel);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.03);
  generator.dispose();
  for (const mesh of [walls, panel]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return target;
}

/** Corners of the space the dice use when at rest, with room for the labels in front of the tray. */
const PLAY_SPACE = [-1, 1].flatMap((side) => [
  new Vector3(side * 2.95, 0, -2.75),
  new Vector3(side * 2.6, 1, -2.8),
  new Vector3(side * (TRAY.innerX + TRAY.rim), 0, TRAY.z + TRAY.innerZ + TRAY.rim + 0.42),
]);

/** Zooms and shifts the picture so the play space fills `safe`. The viewpoint never changes. */
function frameTable(camera: PerspectiveCamera, width: number, height: number, safe: Rect) {
  camera.clearViewOffset();
  camera.updateMatrixWorld();
  let [left, right, top, bottom] = [Infinity, -Infinity, -Infinity, Infinity];
  for (const corner of PLAY_SPACE) {
    const point = corner.clone().applyMatrix4(camera.matrixWorldInverse);
    const x = point.x / -point.z;
    const y = point.y / -point.z;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.max(top, y);
    bottom = Math.min(bottom, y);
  }
  const scale = Math.max(1, Math.min(safe.width / (right - left), safe.height / (top - bottom)));
  camera.fov = (2 * Math.atan(height / 2 / scale) * 180) / Math.PI;
  camera.aspect = width / height;
  const centreX = safe.x + safe.width / 2 - ((left + right) / 2) * scale;
  const centreY = safe.y + safe.height / 2 + ((top + bottom) / 2) * scale;
  camera.setViewOffset(width, height, width / 2 - centreX, height / 2 - centreY, width, height);
  camera.updateProjectionMatrix();
}

function anchorFor(camera: PerspectiveCamera, pose: Pose, size: { width: number; height: number }): DieAnchor {
  const project = (point: Vector3) => {
    const p = point.project(camera);
    return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
  };
  const corners = [-0.5, 0.5].flatMap((x) =>
    [-0.5, 0.5].flatMap((y) =>
      [-0.5, 0.5].map((z) => project(new Vector3(x, y, z).applyQuaternion(pose.rotation).add(pose.position))),
    ),
  );
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const inTray = pose.position.z > TRAY.z - 0.01;
  const label = project(
    inTray
      ? new Vector3(pose.position.x, 0, TRAY.z + TRAY.innerZ + TRAY.rim + 0.2)
      : new Vector3(pose.position.x, 0, pose.position.z + 0.86),
  );
  return {
    box: {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    },
    labelX: label.x,
    labelY: label.y,
  };
}
