'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { Hot, damp } from '../interact';
import { room, sky, useRoom } from '../store';
import { typing } from './Desk';

/* ---------- Dagim: a realistic model of him (MPFB + his photo), his chair, and his day ---------- */
const HELLOS = [
  'ሰላም! I’m Dagim. Welcome to my room.',
  'Click my keyboard and I’ll search my projects for you.',
  'The phone on the desk has my Flutter apps.',
  'Need my CV? The printer on the right prints it.',
  'Buna is ready. Click the coffee to read about me.',
];
const SPINS = ['Wheee!', 'Okay, one more.', 'Still dizzy from the last deploy.', 'Best chair in Addis.'];
const WOKEN = ['Oh, a visitor! One second…', 'Huh? I’m up, I’m up.', 'Someone’s at my screen. Coming!'];
const MORNING = 'Good morning! Let me see what came in overnight.';
const BEDTIME = 'It’s late in Addis. Good night!';

const FACING_YOU = 0.8; // turned toward the overview camera
const FACING_DESK = Math.PI;
const PERSON = '/models/dagim_human.glb';
const CHAIR = '/models/chair.glb';
useGLTF.preload(PERSON);
useGLTF.preload(CHAIR);

/* Contact, measured on the models in Blender (blender/PROGRESS.md):
   chair cushion top 0.525, his seat bottom in the Sit pose 0.48 above his origin;
   mattress top 0.52; lying, his back is 0.133 behind his origin line;
   soles sit 0.104 below the ankle bone and 0.032 below the ball bone. */
const SEAT_LIFT = 0.035; // origin height when seated on the chair (1 cm into the cushion)
const BED_LIFT = 0.03; // origin height when sitting on the edge of the bed
const SOLE: Record<string, number> = { foot_l: 0.104, foot_r: 0.104, ball_l: 0.032, ball_r: 0.032 };
const MATTRESS = 0.52;
const BED_RECT = { x0: -4.47, x1: -2.42, z0: -1.42, z1: -0.42 };
const HEAD_LIMIT = 0.35; // radians he turns his head either way, at most

// his walk between the chair and the bed (x, z on the floor), around the coffee table and the cat
const TO_BED: [number, number][] = [
  [-0.55, -1.3],
  [-1.15, -0.5],
  [-2.25, -0.2],
  [-3.72, 0.05], // beside the bed, where he sits down on its edge
];
const DESK_SPOT: [number, number] = [0.42, -1.95]; // beside the chair, facing the screen
const WALK_SPEED = 0.85; // m/s
// sitting on the bed edge, back to the mattress (origin; his hips land 0.11 behind it)
const EDGE = new THREE.Vector3(-3.72, BED_LIFT, -0.39);
const EDGE_PELVIS = new THREE.Vector3(-3.72, 0.63, -0.5);
// lying: back on the mattress, head on the pillow, feet toward the foot end (see build_bed)
const LIE_AT = new THREE.Vector3(-2.65, MATTRESS + 0.133 - 0.015, -0.92);
const LIE_ROT = new THREE.Euler(-Math.PI / 2, Math.PI / 2, 0, 'YXZ');
const LIE_PELVIS = new THREE.Vector3(LIE_AT.x - 1.066, LIE_AT.y + 0.007, LIE_AT.z);
const Q_EDGE = new THREE.Quaternion();
const Q_LIE = new THREE.Quaternion().setFromEuler(LIE_ROT);

type Mode =
  | 'seated' | 'standing' | 'walking' | 'checking' | 'sittingDown'
  | 'sitOnBed' | 'lyingDown' | 'asleep' | 'sittingUp' | 'standFromBed';
type Plan = { mode: Mode; t0: number; dur: number; from?: THREE.Vector3; to?: THREE.Vector3; fromYaw?: number; toYaw?: number; path?: THREE.Vector3[]; next?: () => void };

function usePerson() {
  const { scene, animations } = useGLTF(PERSON);
  const chair = useGLTF(CHAIR);
  const parts = useMemo(() => {
    let face: THREE.Mesh | null = null;
    const bones: Record<string, THREE.Bone> = {};
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false; // bones move him well outside his rest bounds
        // hair, brows and lashes are cut-outs; everything else is solid
        const cut = /afro|brow|lash|high-poly/i.test(m.name); // the eyes too: a clear cornea sits over the iris
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => {
          const mm = mat as THREE.MeshStandardMaterial;
          mm.transparent = false;
          mm.depthWrite = true;
          mm.alphaTest = cut ? 0.5 : 0;
          if (!cut) mm.alphaMap = null;
          mm.side = cut ? THREE.DoubleSide : THREE.FrontSide;
          if (/afro/i.test(m.name)) mm.roughness = 0.95; // matt curls, not wet ones
          mm.needsUpdate = true;
        });
        if (m.morphTargetDictionary && 'eyeBlinkLeft' in m.morphTargetDictionary) face = m;
      }
      if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone;
    });
    const n = chair.nodes as Record<string, THREE.Object3D>;
    Object.values(n).forEach((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return { face: face as THREE.Mesh | null, bones, base: n.ChairBase, seat: n.Seat };
  }, [scene, chair.nodes]);
  return { scene, animations, ...parts };
}

export function Dagim({ entered }: { entered: boolean }) {
  const view = useRoom((s) => s.view);
  const hello = useRoom((s) => s.hello);
  const reduced = useRoom((s) => s.reduced);
  const [bubble, setBubble] = useState<string | null>(null);
  const [spins, setSpins] = useState(0);
  const [mode, setModeState] = useState<Mode>('seated');

  const roll = useRef<THREE.Group>(null);
  const swivel = useRef<THREE.Group>(null);
  const walker = useRef<THREE.Group>(null);
  const anchor = useRef<THREE.Group>(null);
  const person = usePerson();
  // our own mixer, so the order each frame is fixed: place him, pose him, then settle him on what he touches
  const mixer = useMemo(() => new THREE.AnimationMixer(person.scene), [person.scene]);
  const actions = useMemo(() => {
    const a: Record<string, THREE.AnimationAction> = {};
    person.animations.forEach((c) => (a[c.name] = mixer.clipAction(c)));
    return a;
  }, [mixer, person.animations]);
  const current = useRef<string | null>(null);
  useEffect(
    () => () => {
      mixer.stopAllAction();
      current.current = null; // so the clip starts again if React mounts him twice
    },
    [mixer],
  );
  const plan = useRef<Plan>({ mode: 'seated', t0: 0, dur: 0 });
  const waveAt = useRef(-10);
  const extra = useRef(0); // spin added by clicks, eased back toward zero by the damping
  const yaw = useRef(FACING_YOU);
  const look = useRef(0);
  const headPose = useRef<THREE.Quaternion | null>(null); // the head as the clip left it, without the added turn
  const greeted = useRef(false);
  const lastBusy = useRef(0); // when a visitor last did something
  const wokeAt = useRef(-100); // when a visitor last got him out of bed
  const nextBlink = useRef(2);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const tmp2 = useMemo(() => new THREE.Vector3(), []);

  const say = (text: string, ms = 4200) => {
    setBubble(text);
    window.setTimeout(() => setBubble((b) => (b === text ? null : b)), ms);
  };

  const play = (name: string, fade = 0.45) => {
    if (current.current === name) return;
    const next = actions[name];
    if (!next) return;
    const prev = current.current ? actions[current.current] : null;
    next.reset().setEffectiveWeight(1).play();
    if (prev && !reduced) prev.fadeOut(fade), next.fadeIn(fade);
    else prev?.stop(); // the very first clip starts at once, not out of the rest pose
    current.current = name;
  };

  // any interaction keeps him up; also note it for going back to bed later
  useEffect(() => {
    const off = room.subscribe(() => {
      lastBusy.current = performance.now() / 1000;
    });
    return () => {
      off();
    };
  }, []);

  // says hello on his own shortly after you step in
  useEffect(() => {
    if (!entered || greeted.current) return;
    greeted.current = true;
    lastBusy.current = performance.now() / 1000; // arriving counts: greet first, even at night
    const id = setTimeout(() => {
      if (plan.current.mode === 'seated') room.set((s) => ({ hello: s.hello + 1 }));
    }, 1800);
    return () => clearTimeout(id);
  }, [entered]);

  useEffect(() => {
    if (hello === 0) return;
    const m = plan.current.mode;
    if (m === 'asleep') return wake(WOKEN[(hello - 1) % WOKEN.length]);
    if (m !== 'seated') return;
    say(HELLOS[(hello - 1) % HELLOS.length], 5200);
    waveAt.current = performance.now() / 1000;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hello]);

  useEffect(() => {
    if (spins === 0) return;
    say(SPINS[(spins - 1) % SPINS.length], 2600);
  }, [spins]);

  /* ----- the routine ----- */
  const now = () => performance.now() / 1000;
  const setMode = (p: Plan) => {
    plan.current = p;
    setModeState(p.mode);
  };
  const chairSpot = () => {
    const r = roll.current?.position ?? new THREE.Vector3(...L.chair);
    return new THREE.Vector3(r.x, 0, r.z);
  };
  const v3 = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const pathLength = (p: THREE.Vector3[]) => p.slice(1).reduce((n, b, i) => n + b.distanceTo(p[i]), 0);
  const bedSide = () => v3(...TO_BED[TO_BED.length - 1]);

  function goToBed() {
    say(BEDTIME, 3000);
    const start = chairSpot();
    const stand = start.clone().add(v3(-0.35, 0.3));
    setMode({
      mode: 'standing', t0: now(), dur: 1.1, from: start, to: stand, fromYaw: yaw.current, toYaw: Math.atan2(-0.35, 0.3),
      next: () => {
        const path = [stand, ...TO_BED.map(([x, z]) => v3(x, z))];
        setMode({
          mode: 'walking', t0: now(), dur: pathLength(path) / WALK_SPEED, path,
          // sit on the edge with his back to the mattress, then swing his legs up and lie back
          next: () => setMode({
            mode: 'sitOnBed', t0: now(), dur: 1.2, from: bedSide(), to: EDGE, toYaw: 0,
            next: () => setMode({
              mode: 'lyingDown', t0: now(), dur: 1.8,
              next: () => {
                room.set({ asleep: true });
                setMode({ mode: 'asleep', t0: now(), dur: 0 });
              },
            }),
          }),
        });
      },
    });
  }

  function wake(line: string) {
    if (plan.current.mode !== 'asleep') return;
    room.set({ asleep: false });
    wokeAt.current = now();
    say(line, 3600);
    // the same way back: sit up on the edge, stand, walk to the desk
    setMode({
      mode: 'sittingUp', t0: now(), dur: 1.5,
      next: () => setMode({
        mode: 'standFromBed', t0: now(), dur: 1.1, from: EDGE, to: bedSide(),
        next: () => {
          const path = [bedSide(), ...TO_BED.slice(0, -1).reverse().map(([x, z]) => v3(x, z)), v3(...DESK_SPOT)];
          setMode({
            mode: 'walking', t0: now(), dur: pathLength(path) / WALK_SPEED, path,
            next: () => setMode({
              mode: 'checking', t0: now(), dur: 2.2,
              next: () => {
                const from = v3(...DESK_SPOT);
                setMode({
                  mode: 'sittingDown', t0: now(), dur: 1.1, from, to: chairSpot(), fromYaw: FACING_DESK, toYaw: FACING_YOU,
                  next: () => {
                    yaw.current = FACING_YOU;
                    extra.current = 0;
                    setMode({ mode: 'seated', t0: now(), dur: 0 });
                    lastBusy.current = now();
                    room.set((s) => ({ hello: s.hello + 1 }));
                  },
                });
              },
            }),
          });
        },
      }),
    });
  }

  /** How far to raise him so his lowest sole touches the floor, from the posed bones. */
  const floorLift = () => {
    let low = Infinity;
    for (const name in SOLE) {
      const b = person.bones[name];
      if (b) low = Math.min(low, tmp.setFromMatrixPosition(b.matrixWorld).y - SOLE[name]);
    }
    return low === Infinity ? 0 : -low;
  };

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const t = clock.elapsedTime;
    const s = room.get();
    const p = plan.current;
    const k = p.dur ? Math.min(1, (now() - p.t0) / (reduced ? 0.01 : p.dur)) : 1;
    const ease = k * k * (3 - 2 * k);
    const night = s.dayMode === 'night' || (s.dayMode === 'auto' && sky.t < 0.18);
    const morning = s.dayMode === 'day' || (s.dayMode === 'auto' && sky.t > 0.45);
    const since = now() - waveAt.current;
    const waving = since < 2.6 && !reduced && p.mode === 'seated';
    const atDesk = p.mode === 'seated' && (s.view === 'desk' || typing.n >= 0);
    const aside = s.view === 'monitor' || s.view === 'phone';

    // the chair rolls in to type, and out of the camera's way on the monitor
    if (roll.current) {
      const [cx, cy, cz] = L.chair;
      const gx = cx + (aside ? -0.85 : 0);
      const gz = cz + (aside ? 0.45 : atDesk ? -0.14 : 0);
      roll.current.position.set(damp(roll.current.position.x, gx, 4, dt), cy, damp(roll.current.position.z, gz, 4, dt));
    }
    if (swivel.current) {
      const want = p.mode === 'seated' ? (atDesk && !waving ? FACING_DESK : FACING_YOU) + extra.current : swivel.current.rotation.y;
      yaw.current = reduced ? want : damp(yaw.current, want, spinning(extra.current, yaw.current) ? 2.2 : 3.5, dt);
      swivel.current.rotation.y = yaw.current;
    }

    const w = walker.current;
    if (!w) return;
    w.rotation.order = 'YXZ';

    /* 1. where he is and which clip he plays. "settle" says how his height is found after posing:
          a fixed height, his soles on the floor, a blend of the two, or his hips held on a path. */
    let settle: 'fixed' | 'floor' | 'blend' | 'hips' = 'fixed';
    let fixedY = 0;
    let blendFrom = 0; // 0: fixed height, 1: floor, mixed by `blendTo`
    let blendTo = 0;
    switch (p.mode) {
      case 'seated': {
        const r = roll.current!.position;
        w.position.set(r.x, SEAT_LIFT, r.z);
        w.rotation.set(0, yaw.current, 0);
        play(waving ? 'Wave' : atDesk && typing.n >= 0 ? 'Type' : 'Sit');
        fixedY = SEAT_LIFT;
        // bedtime: dark, and nobody has done anything for a while
        if (night && s.view === 'overview' && !bubble && now() - lastBusy.current > (now() - wokeAt.current < 60 ? 25 : 12) && entered) goToBed();
        break;
      }
      case 'standing':
      case 'sittingDown':
      case 'sitOnBed':
      case 'standFromBed': {
        // rising from (or lowering onto) a seat: the feet stay on the floor, the hips meet the seat
        w.position.lerpVectors(p.from!, p.to!, ease);
        const fromYaw = p.fromYaw ?? w.rotation.y;
        const toYaw = p.toYaw ?? 0;
        if (p.mode === 'sitOnBed') w.rotation.set(0, dampAngle(w.rotation.y, toYaw, 5, dt), 0);
        else if (p.mode === 'standFromBed') w.rotation.set(0, 0, 0);
        else w.rotation.set(0, THREE.MathUtils.lerp(fromYaw, toYaw, ease), 0);
        const up = p.mode === 'standing' || p.mode === 'standFromBed';
        play(up ? 'Stand' : 'Sit', p.dur * 0.9);
        settle = 'blend';
        fixedY = p.mode === 'sitOnBed' || p.mode === 'standFromBed' ? BED_LIFT : SEAT_LIFT;
        blendFrom = up ? 0 : 1;
        blendTo = up ? 1 : 0;
        break;
      }
      case 'walking': {
        const path = p.path!;
        let d = (now() - p.t0) * WALK_SPEED;
        let i = 0;
        while (i < path.length - 2 && d > path[i].distanceTo(path[i + 1])) d -= path[i].distanceTo(path[i + 1]), i++;
        const a = path[i], b = path[i + 1];
        const seg = Math.min(1, d / Math.max(1e-3, a.distanceTo(b)));
        w.position.lerpVectors(a, b, seg);
        const heading = Math.atan2(b.x - a.x, b.z - a.z);
        w.rotation.set(0, dampAngle(w.rotation.y, heading, 8, dt), 0);
        play('Walk', 0.35);
        settle = 'floor';
        break;
      }
      case 'checking': {
        w.position.set(DESK_SPOT[0], 0, DESK_SPOT[1]);
        w.rotation.set(0, dampAngle(w.rotation.y, FACING_DESK, 6, dt), 0);
        play('Stand');
        settle = 'floor';
        break;
      }
      case 'lyingDown':
      case 'sittingUp': {
        // the body turns about his hips, which glide from the bed edge to the middle of the mattress
        const kk = p.mode === 'lyingDown' ? ease : 1 - ease;
        w.quaternion.slerpQuaternions(Q_EDGE, Q_LIE, kk);
        // knees stay bent while his legs swing over the edge; they straighten once they are above the bed
        if (p.mode === 'sittingUp') play('Sit', p.dur * 0.5);
        else if (k > 0.4) play('Lie', p.dur * 0.6);
        settle = 'hips';
        tmp2.lerpVectors(EDGE_PELVIS, LIE_PELVIS, kk);
        if (p.mode === 'sittingUp' && k > 0.2 && s.asleep) room.set({ asleep: false });
        break;
      }
      case 'asleep': {
        w.position.copy(LIE_AT);
        w.quaternion.setFromEuler(LIE_ROT);
        play('Lie');
        fixedY = LIE_AT.y;
        // a visitor at his screen, or the morning, gets him up
        const touched = s.hovered === 'monitor' || s.view === 'monitor' || s.view === 'desk' || (s.search > 0 && typing.n >= 0);
        if (morning) wake(MORNING);
        else if (touched) wake(WOKEN[Math.floor(t) % WOKEN.length]);
        break;
      }
    }

    /* 2. pose him; the clips set every bone, then the head turn is added on top, inside natural limits */
    const head = person.bones.head;
    // the mixer skips bones whose value did not change, so take last frame's turn off first or it adds up
    if (head && headPose.current) head.quaternion.copy(headPose.current);
    mixer.update(reduced ? 1 / 60 : dt);
    if (head) headPose.current = (headPose.current ?? new THREE.Quaternion()).copy(head.quaternion);
    if (head && !reduced) {
      const want = p.mode === 'seated' ? (waving ? Math.sin(since * 3) * 0.12 : Math.sin(t * 0.4) * 0.25) : p.mode === 'checking' ? Math.sin(t * 1.3) * 0.15 : 0;
      look.current = THREE.MathUtils.clamp(damp(look.current, want, 4, dt), -HEAD_LIMIT, HEAD_LIMIT);
      head.rotateY(look.current);
      if (p.mode === 'checking') head.rotateX(0.18);
    }

    /* 3. settle him on what he touches: floor, chair or mattress, never through them */
    if (settle !== 'fixed') {
      if (settle !== 'hips') w.position.y = 0;
      w.updateMatrixWorld(true);
      if (settle === 'floor') w.position.y = floorLift();
      else if (settle === 'blend') {
        const floor = floorLift();
        w.position.y = Math.max(floor, THREE.MathUtils.lerp(blendFrom ? floor : fixedY, blendTo ? floor : fixedY, ease));
      }
      else {
        const pel = person.bones.pelvis;
        if (pel) {
          tmp.setFromMatrixPosition(pel.matrixWorld);
          const dx = tmp2.x - tmp.x, dy = tmp2.y - tmp.y, dz = tmp2.z - tmp.z;
          w.position.x += dx; w.position.y += dy; w.position.z += dz;
          // lift only: his head and chest stay above the mattress while he lies back or sits up
          let lift = floorLift() - dy; // and his feet above the floor
          for (const [name, clear] of [['head', 0.1], ['spine_03', 0.11], ['neck_01', 0.08]] as const) {
            const b = person.bones[name];
            if (!b) continue;
            tmp.setFromMatrixPosition(b.matrixWorld).add({ x: dx, y: dy, z: dz } as THREE.Vector3);
            const onBed = tmp.x > BED_RECT.x0 && tmp.x < BED_RECT.x1 && tmp.z > BED_RECT.z0 && tmp.z < BED_RECT.z1;
            lift = Math.max(lift, (onBed ? MATTRESS + clear : clear) - tmp.y);
          }
          w.position.y += Math.max(0, lift);
        }
      }
    }

    // speech and z's: just above his head, whatever pose he is in
    if (anchor.current && head) {
      w.updateMatrixWorld(true);
      head.getWorldPosition(tmp);
      // by the bed the bubble sits to his right, or the edge of the screen would cut it off
      anchor.current.position.set(tmp.x + 0.1 + (p.mode === 'asleep' ? 0 : THREE.MathUtils.clamp(-2.6 - tmp.x, 0, 1.1)), tmp.y + 0.38, tmp.z);
    }
    if (k >= 1 && p.next && p.mode !== 'seated' && p.mode !== 'asleep') {
      const next = p.next;
      p.next = undefined;
      next();
    }

    // face: blinks, eyes shut in bed, a smile while he talks
    const face = person.face;
    if (face && face.morphTargetDictionary && face.morphTargetInfluences) {
      const dict = face.morphTargetDictionary;
      const inf = face.morphTargetInfluences;
      if (t > nextBlink.current + 0.14) nextBlink.current = t + 2.5 + Math.random() * 3;
      const blink = p.mode === 'asleep' || (p.mode === 'lyingDown' && k > 0.6) ? 1 : t > nextBlink.current ? 1 : 0;
      for (const n of ['eyeBlinkLeft', 'eyeBlinkRight']) if (n in dict) inf[dict[n]] = damp(inf[dict[n]], blink, 30, dt);
      const smile = bubble && p.mode !== 'asleep' ? 0.55 : 0.18;
      for (const n of ['mouthSmileLeft', 'mouthSmileRight']) if (n in dict) inf[dict[n]] = damp(inf[dict[n]], smile, 6, dt);
      if ('jawOpen' in dict) inf[dict.jawOpen] = bubble && !reduced && p.mode !== 'asleep' ? (Math.sin(t * 14) * 0.5 + 0.5) * 0.12 : 0;
    }
  });

  const spin = () => {
    if (plan.current.mode !== 'seated') return;
    extra.current += Math.PI * 4;
    setSpins((n) => n + 1);
  };

  const sleeping = mode === 'asleep';
  return (
    <group>
      <group ref={roll} position={L.chair}>
        <primitive object={person.base} />
        <group ref={swivel} rotation={[0, FACING_YOU, 0]}>
          <Hot id="chair" label="Spin the chair" onSelect={spin} grow={1.02} labelAt={[0, 0.3, 0.45]}>
            <primitive object={person.seat} />
          </Hot>
        </group>
      </group>
      <group ref={walker} position={L.chair}>
        <Hot
          id="dagim"
          label={sleeping ? 'Shh, he’s asleep. Click to wake him' : 'Say hello to Dagim'}
          onSelect={() => room.set((s) => ({ hello: s.hello + 1 }))}
          grow={1.02}
          labelAt={sleeping ? [0, 1.2, 0.3] : [0, 1.62, 0]}
          marker={mode === 'seated' ? [0, 1.58, 0] : undefined}
        >
          <primitive object={person.scene} />
        </Hot>
      </group>
      {/* speech and z's follow him in world space, whatever pose he is in */}
      <group ref={anchor} position={L.chair}>
        {bubble && (view === 'overview' || view === 'desk') && (
          <Html center zIndexRange={[25, 15]} pointerEvents="none">
            <div className="bubble bubble-me" role="status">
              {bubble}
            </div>
          </Html>
        )}
        {sleeping && !reduced && <Zzz />}
      </group>
    </group>
  );
}

/** Little z's floating up from the pillow. */
function Zzz() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    g.current.children.forEach((c, i) => {
      const p = (clock.elapsedTime * 0.35 + i / 3) % 1;
      c.position.set(0.12 + p * 0.22, -0.25 + p * 0.5, 0);
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2].map((i) => (
        <Html key={i} center zIndexRange={[24, 14]} pointerEvents="none">
          <span className="zzz" style={{ animationDelay: `${i * 0.9}s` }}>
            z
          </span>
        </Html>
      ))}
    </group>
  );
}

function dampAngle(a: number, b: number, lambda: number, dt: number) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * (1 - Math.exp(-lambda * dt));
}

/** True while a click-spin is still winding down, so the chair coasts instead of snapping. */
function spinning(extra: number, yaw: number) {
  return Math.abs(yaw - (FACING_YOU + extra)) > 0.6 && Math.abs(yaw - (FACING_DESK + extra)) > 0.6;
}
