'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { Hot, damp } from '../interact';
import { room, useRoom } from '../store';
import { skillGroups } from '../../../data/content';
import { makeClockFace, makeDiploma, makeNeon, makeRug, makeSpine } from '../textures';
import { mats } from './Sky';
import { Enclosure } from './Enclosure';

const WALL_H = 3.3;

/* ---------- Floor slab, back wall and window wall; Enclosure closes the rest ---------- */
export function Shell() {
  const planks = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext('2d')!;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 16; i++) {
      // planks of different lengths, each its own tone of warm oak
      let x = -rnd() * 400;
      while (x < 1024) {
        const len = 260 + rnd() * 380;
        const l = 49 + rnd() * 9;
        ctx.fillStyle = `hsl(${30 + rnd() * 6}, ${30 + rnd() * 8}%, ${l}%)`;
        ctx.fillRect(x, i * 64, len, 64);
        // grain
        for (let g = 0; g < 9; g++) {
          ctx.strokeStyle = `rgba(70,40,20,${0.06 + rnd() * 0.08})`;
          ctx.lineWidth = 1 + rnd() * 1.5;
          ctx.beginPath();
          const gy = i * 64 + 4 + rnd() * 56;
          ctx.moveTo(x, gy);
          for (let gx = x; gx < x + len; gx += 40) ctx.lineTo(gx, gy + Math.sin(gx / (30 + rnd() * 40)) * 2.5);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(40,20,10,0.35)';
        ctx.fillRect(x, i * 64, 2, 64);
        x += len;
      }
      ctx.fillStyle = 'rgba(40,20,10,0.32)';
      ctx.fillRect(0, i * 64, 1024, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = 8;
    mats.floor.map = t;
    mats.floor.needsUpdate = true;
    return t;
  }, []);
  const fw = 9.2, fd = 6.8;
  return (
    <group>
      <mesh position={[0.1, -0.13, L.backWall + fd / 2]} receiveShadow>
        <boxGeometry args={[fw, 0.26, fd]} />
        <primitive object={mats.floor} attach="material" />
      </mesh>
      {/* back wall */}
      <mesh position={[0.1, (WALL_H - 0.26) / 2, L.backWall - 0.08]} receiveShadow>
        <boxGeometry args={[fw, WALL_H + 0.26, 0.16]} />
        <primitive object={mats.wall} attach="material" />
      </mesh>
      {/* left wall, with a hole for the window */}
      <LeftWall depth={fd} />
      {/* skirting */}
      <mesh position={[0.1, 0.06, L.backWall + 0.012]}>
        <boxGeometry args={[fw, 0.12, 0.025]} />
        <primitive object={mats.trim} attach="material" />
      </mesh>
      <mesh position={[L.leftWall + 0.012, 0.06, L.backWall + fd / 2]}>
        <boxGeometry args={[0.025, 0.12, fd]} />
        <primitive object={mats.trim} attach="material" />
      </mesh>
      {/* a tilet band painted round the walls */}
      <TiletStripe />
    </group>
  );
}

function LeftWall({ depth }: { depth: number }) {
  const [, wy, wz] = L.window;
  const ww = 1.7, wh = 1.3;
  const z0 = L.backWall, z1 = L.backWall + depth;
  const x = L.leftWall - 0.08;
  const seg = (y0: number, y1: number, za: number, zb: number, key: string) => (
    <mesh key={key} position={[x, (y0 + y1) / 2, (za + zb) / 2]} receiveShadow castShadow>
      <boxGeometry args={[0.16, y1 - y0, zb - za]} />
      <primitive object={mats.side} attach="material" />
    </mesh>
  );
  return (
    <group>
      {seg(-0.26, wy - wh / 2, z0 - 0.16, z1, 'below')}
      {seg(wy + wh / 2, WALL_H, z0 - 0.16, z1, 'above')}
      {seg(wy - wh / 2, wy + wh / 2, z0 - 0.16, wz - ww / 2, 'back')}
      {seg(wy - wh / 2, wy + wh / 2, wz + ww / 2, z1, 'front')}
    </group>
  );
}

function TiletStripe() {
  const t = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#F1E8D8';
    ctx.fillRect(0, 0, 512, 32);
    ctx.fillStyle = '#2E9A6E';
    ctx.fillRect(0, 0, 512, 4);
    ctx.fillRect(0, 28, 512, 4);
    const cols = ['#C8452F', '#FFB03B', '#3C6FD1', '#FFB03B'];
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = cols[i % 4];
      const x = i * 32;
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 16, 5);
      ctx.lineTo(x + 32, 16);
      ctx.lineTo(x + 16, 27);
      ctx.fill();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = THREE.RepeatWrapping;
    tx.repeat.set(14, 1);
    return tx;
  }, []);
  const tz = useMemo(() => {
    const c = t.clone();
    c.repeat.set(10, 1);
    c.needsUpdate = true;
    return c;
  }, [t]);
  return (
    <group>
      <mesh position={[0.1, 2.95, L.backWall + 0.001]}>
        <planeGeometry args={[9.2, 0.09]} />
        <meshStandardMaterial map={t} roughness={0.8} />
      </mesh>
      <mesh position={[L.leftWall + 0.001, 2.95, L.backWall + 3.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[6.8, 0.09]} />
        <meshStandardMaterial map={tz} roughness={0.8} />
      </mesh>
      <Enclosure stripe={tz} />
    </group>
  );
}

export function Rug() {
  const t = useMemo(() => makeRug(), []);
  return (
    <mesh position={L.rug} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[3.0, 2.0]} />
      <meshStandardMaterial map={t} roughness={0.95} />
    </mesh>
  );
}

/* ---------- Bookshelf: one book per skill group ---------- */
function Book({ group, x, y, h, w }: { group: (typeof skillGroups)[number]; x: number; y: number; h: number; w: number }) {
  const ref = useRef<THREE.Group>(null);
  const spine = useMemo(() => makeSpine(group.title, group.color), [group]);
  const picked = useRoom((s) => s.book === group.id);
  const view = useRoom((s) => s.view);
  const [hover, setHover] = useState(false);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const out = picked ? 0.2 : hover && view === 'shelf' ? 0.07 : 0;
    ref.current.position.z = damp(ref.current.position.z, out, 9, dt);
    ref.current.rotation.x = damp(ref.current.rotation.x, picked ? -0.12 : 0, 9, dt);
  });
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: group.color, roughness: 0.6 });
    const paper = new THREE.MeshStandardMaterial({ color: '#F4ECDD', roughness: 0.9 });
    const front = new THREE.MeshStandardMaterial({ map: spine, roughness: 0.55 });
    return [side, side, paper, paper, front, side];
  }, [group.color, spine]);
  return (
    <group ref={ref}>
      <mesh
        position={[x, y + h / 2, 0]}
        material={mats}
        castShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
        onClick={(e) => {
          e.stopPropagation();
          room.go('shelf');
          room.set((s) => ({ book: s.book === group.id ? null : group.id }));
        }}
      >
        <boxGeometry args={[w, h, 0.24]} />
      </mesh>
    </group>
  );
}

function Globe() {
  const g = useRef<THREE.Group>(null);
  const reduced = useRoom((s) => s.reduced);
  useFrame((_, dt) => {
    if (g.current && !reduced) g.current.rotation.y += dt * 0.5;
  });
  // Addis Ababa: 9.0° N, 38.7° E
  const lat = THREE.MathUtils.degToRad(9), lon = THREE.MathUtils.degToRad(38.7);
  const r = 0.16;
  const dot: [number, number, number] = [r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(lon)];
  return (
    <group position={[0.35, 2.02 + 0.2, 0]}>
      <mesh position={[0, -0.19, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.03, 20]} />
        <meshStandardMaterial color="#C9A227" metalness={0.7} roughness={0.3} />
      </mesh>
      <group rotation={[0, 0, 0.41]}>
        <group ref={g}>
          <mesh>
            <sphereGeometry args={[r * 0.97, 32, 20]} />
            <meshStandardMaterial color="#1B3E6B" roughness={0.5} />
          </mesh>
          <mesh>
            <icosahedronGeometry args={[r, 3]} />
            <meshBasicMaterial color="#5FE0C8" wireframe transparent opacity={0.45} />
          </mesh>
          <mesh position={dot}>
            <sphereGeometry args={[0.016, 12, 8]} />
            <meshBasicMaterial color="#FFB03B" toneMapped={false} />
          </mesh>
        </group>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[r + 0.02, 0.005, 6, 48, Math.PI * 1.2]} />
          <meshStandardMaterial color="#C9A227" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

const ROBOT_LINES = [
  'Hey, I\u2019m Dagim! Well, his robot. Welcome to the room.',
  'Beep. Click the keyboard: it searches his projects.',
  'Boop. The phone on the desk has all his Flutter apps.',
  'I keep the server rack blinking. Mostly.',
  'The train never stops. Neither do his deploys.',
];

const ROBOT = '/models/robot.glb';
useGLTF.preload(ROBOT);

/** The robot, modelled in Blender (blender/build_models.py): body, head and two arms are named joints. */
function Robot() {
  const { nodes, materials } = useGLTF(ROBOT);
  const rig = useMemo(() => {
    const n = nodes as Record<string, THREE.Object3D>;
    Object.values(n).forEach((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    const m = materials as Record<string, THREE.MeshStandardMaterial>;
    return { root: n.Robot, body: n.RobotBody, head: n.RobotHead, armR: n.RobotArmR, armL: n.RobotArmL, eye: m.RobotEye, bulb: m.RobotBulb };
  }, [nodes, materials]);
  const reduced = useRoom((s) => s.reduced);
  const poked = useRoom((s) => s.robot);
  const view = useRoom((s) => s.view);
  const [line, setLine] = useState<string | null>(null);
  const pokedAt = useRef(-10);

  useEffect(() => {
    if (!poked) return;
    setLine(ROBOT_LINES[(poked - 1) % ROBOT_LINES.length]);
    pokedAt.current = performance.now() / 1000;
    const id = setTimeout(() => setLine(null), 4800);
    return () => clearTimeout(id);
  }, [poked]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const since = performance.now() / 1000 - pokedAt.current;
    const excited = since < 2.2;
    rig.body.position.y = !reduced && excited ? Math.abs(Math.sin(since * 9)) * 0.05 * Math.max(0, 1 - since / 2.2) : 0;
    if (reduced) return;
    const wave = excited ? 1 : Math.max(0, Math.sin(t * 0.6)) ** 2;
    rig.armR.rotation.z = 0.25 + wave * (1.9 + Math.sin(t * (excited ? 16 : 10)) * 0.35);
    rig.armL.rotation.z = excited ? -(2.15 + Math.sin(t * 16 + 1) * 0.35) : -0.25;
    rig.head.rotation.y = excited ? Math.sin(since * 6) * 0.3 : Math.sin(t * 0.8) * 0.4;
    const blink = t % 3.6 < 0.12;
    const eye = excited ? '#FFCD1F' : blink ? '#1B1A40' : '#5FE0C8';
    rig.eye.color.set(eye);
    rig.eye.emissive.set(eye);
    const bulb = excited && Math.sin(t * 20) > 0 ? '#FFCD1F' : '#C8452F';
    rig.bulb.color.set(bulb);
    rig.bulb.emissive.set(bulb);
  });

  return (
    <Hot id="robot" label="Say hi to the robot" onSelect={() => room.set((s) => ({ robot: s.robot + 1 }))} grow={1.15} position={[-0.38, 1.47, 0.02]} pivot={[0, 0, 0]} labelAt={[0, 0.42, 0]}>
      <primitive object={rig.root} scale={0.9} />
      {line && (view === 'overview' || view === 'shelf') && (
        <Html position={[0.05, 0.5, 0]} center zIndexRange={[26, 16]} pointerEvents="none">
          <div className="bubble bubble-robot" role="status">
            {line}
          </div>
        </Html>
      )}
    </Hot>
  );
}

export function Shelf() {
  const W = 1.4, H = 2.02, D = 0.34;
  const boards = [0.04, 0.52, 1.0, 1.47, 1.98];
  const books: { g: (typeof skillGroups)[number]; x: number; y: number; h: number; w: number }[] = [];
  // skill books across the two middle shelves
  let bx = -W / 2 + 0.12;
  skillGroups.slice(0, 4).forEach((g, i) => {
    const w = 0.075 + (i % 2) * 0.02;
    books.push({ g, x: bx + w / 2, y: 1.0 + 0.02, h: 0.34 + (i % 3) * 0.03, w });
    bx += w + 0.012;
  });
  bx = -W / 2 + 0.16;
  skillGroups.slice(4).forEach((g, i) => {
    const w = 0.08 + (i % 2) * 0.015;
    books.push({ g, x: bx + w / 2, y: 0.52 + 0.02, h: 0.36 - (i % 2) * 0.03, w });
    bx += w + 0.012;
  });
  const fillers = [
    [0.2, 0.52, 0.06, 0.3, '#4B4785'], [0.28, 0.52, 0.05, 0.28, '#C9A227'], [0.35, 0.52, 0.07, 0.33, '#25235A'],
    [0.25, 1.0, 0.06, 0.28, '#8EE3C8'], [-0.5, 0.04, 0.32, 0.06, '#C8452F'], [-0.5, 0.1, 0.3, 0.06, '#F1E8D8'],
  ] as const;
  return (
    <Hot id="shelf" label="My skills" onSelect={() => room.go('shelf')} grow={1.02} position={L.shelf} labelAt={[0, H + 0.55, 0]} marker={[0, H + 0.48, 0.1]}>
      {/* frame */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * W) / 2, H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.04, H, D]} />
          <meshStandardMaterial color="#6B4630" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, H / 2, -D / 2 + 0.01]} receiveShadow>
        <boxGeometry args={[W, H, 0.02]} />
        <meshStandardMaterial color="#3B3168" roughness={0.9} />
      </mesh>
      {boards.map((y) => (
        <group key={y}>
          <mesh position={[0, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[W, 0.035, D]} />
            <meshStandardMaterial color="#6B4630" roughness={0.6} />
          </mesh>
          {y > 0.1 && y < 1.9 && (
            <mesh position={[0, y - 0.022, D / 2 - 0.02]}>
              <boxGeometry args={[W - 0.06, 0.006, 0.01]} />
              <meshBasicMaterial color="#FFC27A" toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
      <pointLight position={[0, 1.2, 0.4]} color="#FFC27A" intensity={1.2} distance={1.8} />
      <group position={[0, 0, 0.03]}>
        {books.map((b) => (
          <Book key={b.g.id} group={b.g} x={b.x} y={b.y} h={b.h} w={b.w} />
        ))}
        {fillers.map(([x, y, w, h, c], i) => (
          <mesh key={i} position={i > 3 ? [x, y + 0.03 + h / 2 - 0.03, 0] : [x, y + 0.02 + h / 2, 0]} castShadow>
            <boxGeometry args={i > 3 ? [w, h, 0.22] : [w, h, 0.22]} />
            <meshStandardMaterial color={c} roughness={0.7} />
          </mesh>
        ))}
      </group>
      <Robot />
      <Globe />
      {/* a Rubik-style cube */}
      <group position={[0.42, 1.5, 0.03]} rotation={[0, 0.5, 0]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[((i & 1) - 0.5) * 0.052, ((i >> 1 & 1) - 0.5) * 0.052, ((i >> 2) - 0.5) * 0.052]} castShadow>
            <boxGeometry args={[0.05, 0.05, 0.05]} />
            <meshStandardMaterial color={['#C8452F', '#FFB03B', '#2E9A6E', '#3C6FD1', '#F1E8D8', '#C8452F', '#3C6FD1', '#FFB03B'][i]} roughness={0.4} />
          </mesh>
        ))}
      </group>
    </Hot>
  );
}

/* ---------- Server rack with blinking lights ---------- */
export function Rack() {
  const leds = useRef<THREE.InstancedMesh>(null);
  const n = 36;
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const reduced = useRoom((s) => s.reduced);
  const last = useRef(0);
  const palette = useMemo(() => ['#3BFF9E', '#3BFF9E', '#3BFF9E', '#FFB03B', '#5FB8FF', '#1A1940'].map((c) => new THREE.Color(c)), []);
  useEffect(() => {
    const m = leds.current;
    if (!m) return;
    for (let i = 0; i < n; i++) {
      tmp.position.set(-0.18 + (i % 6) * 0.03, 0.15 + Math.floor(i / 6) * 0.14, 0.281);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      m.setColorAt(i, palette[i % palette.length]);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [palette, tmp]);
  useFrame(({ clock }) => {
    const m = leds.current;
    if (!m || reduced || clock.elapsedTime - last.current < 0.12) return;
    last.current = clock.elapsedTime;
    for (let k = 0; k < 5; k++) m.setColorAt(Math.floor(Math.random() * n), palette[Math.floor(Math.random() * palette.length)]);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group position={L.rack} rotation={[0, 0.25, 0]}>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 1.0, 0.55]} />
        <meshStandardMaterial color="#14132F" metalness={0.4} roughness={0.5} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[0, 0.15 + i * 0.14, 0.276]}>
          <boxGeometry args={[0.54, 0.11, 0.01]} />
          <meshStandardMaterial color="#25235A" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      <instancedMesh ref={leds} args={[undefined, undefined, n]} raycast={() => null}>
        <boxGeometry args={[0.016, 0.016, 0.006]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ---------- Wall clock on Addis Ababa time ---------- */
export function Clock() {
  const face = useMemo(() => makeClockFace(), []);
  const h = useRef<THREE.Mesh>(null);
  const m = useRef<THREE.Mesh>(null);
  const s = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const now = new Date();
    const utc = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds() + now.getUTCMilliseconds() / 1000;
    const t = (utc + 3 * 3600) % 43200;
    if (h.current) h.current.rotation.z = -(t / 43200) * Math.PI * 2;
    if (m.current) m.current.rotation.z = -((t % 3600) / 3600) * Math.PI * 2;
    if (s.current) s.current.rotation.z = -((t % 60) / 60) * Math.PI * 2;
  });
  const hand = (ref: React.RefObject<THREE.Mesh | null>, len: number, w: number, color: string, z: number) => (
    <mesh ref={ref} position={[0, 0, z]}>
      <shapeGeometry args={[(() => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, -0.03); sh.lineTo(w / 2, -0.03); sh.lineTo(w / 4, len); sh.lineTo(-w / 4, len); sh.closePath(); return sh; })()]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
  return (
    <Hot id="clock" label="Addis Ababa time, UTC+3" onSelect={() => {}} grow={1.04} position={L.clock} labelAt={[0, 0.38, 0.1]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.27, 0.27, 0.04, 48]} />
        <meshStandardMaterial color="#14132F" />
      </mesh>
      <mesh position={[0, 0, 0.021]}>
        <circleGeometry args={[0.25, 48]} />
        <meshStandardMaterial map={face} roughness={0.6} />
      </mesh>
      {hand(h, 0.13, 0.03, '#1C1B3F', 0.024)}
      {hand(m, 0.2, 0.022, '#1C1B3F', 0.026)}
      {hand(s, 0.21, 0.008, '#C8452F', 0.028)}
    </Hot>
  );
}

/* ---------- Neon sign: ዳግም ---------- */
export function Neon() {
  const [map, setMap] = useState<THREE.Texture | null>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const reduced = useRoom((s) => s.reduced);
  useEffect(() => {
    let alive = true;
    makeNeon().then((t) => alive && setMap(t));
    return () => {
      alive = false;
    };
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // a mostly steady glow with the odd flicker
    const flick = reduced ? 1 : (t % 7 > 6.6 ? (Math.sin(t * 60) > 0 ? 1 : 0.35) : 1);
    if (mat.current) mat.current.opacity = flick;
    if (light.current) light.current.intensity = 1.6 * flick;
  });
  return (
    <Hot id="neon" label="ዳግም, my name in Ge'ez" onSelect={() => {}} grow={1.03} position={L.neon} labelAt={[0, 0.45, 0.1]}>
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[1.25, 0.56]} />
        <meshStandardMaterial color="#3A3878" transparent opacity={0.5} roughness={0.2} />
      </mesh>
      {map && (
        <mesh position={[0, 0, 0.01]}>
          <planeGeometry args={[1.3, 0.53]} />
          <meshBasicMaterial ref={mat} map={map} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      <pointLight ref={light} position={[0, 0, 0.4]} color="#FF5C8C" intensity={1.6} distance={2.6} />
    </Hot>
  );
}

export function Diploma() {
  const t = useMemo(() => makeDiploma(), []);
  return (
    <Hot id="diploma" label="BSc Software Engineering, 2025" onSelect={() => room.go('coffee')} grow={1.05} position={L.diploma} labelAt={[0, 0.36, 0.1]} marker={[0, 0.3, 0.05]}>
      <mesh castShadow>
        <boxGeometry args={[0.6, 0.47, 0.03]} />
        <meshStandardMaterial color="#C9A227" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.016]}>
        <planeGeometry args={[0.52, 0.39]} />
        <meshStandardMaterial map={t} roughness={0.8} />
      </mesh>
    </Hot>
  );
}

/* ---------- Cabinet and printer: prints the CV ---------- */
export function Printer() {
  const cv = useTexture('/img/me/cv-page.webp');
  cv.colorSpace = THREE.SRGBColorSpace;
  const paper = useRef<THREE.Group>(null);
  const led = useRef<THREE.MeshBasicMaterial>(null);
  const printing = useRoom((s) => s.printing);
  const startedAt = useRef(-10);
  const lastSeen = useRef(printing);

  useFrame(({ clock }) => {
    if (printing !== lastSeen.current) {
      lastSeen.current = printing;
      startedAt.current = clock.elapsedTime;
    }
    const p = Math.min(1, Math.max(0, (clock.elapsedTime - startedAt.current) / 1.8));
    const e = p < 1 ? p * p * (3 - 2 * p) : 1;
    if (paper.current) {
      paper.current.position.z = -0.12 + e * 0.36;
      paper.current.position.y = 0.105 - e * 0.035;
      paper.current.rotation.x = e * 0.12;
      paper.current.visible = clock.elapsedTime - startedAt.current < 600;
    }
    if (led.current) {
      const busy = p > 0 && p < 1;
      led.current.color.set(busy ? (Math.sin(clock.elapsedTime * 20) > 0 ? '#FFB03B' : '#3A2A10') : '#3BFF9E');
    }
  });

  return (
    <Hot
      id="printer"
      label="Print my CV"
      onSelect={() => {
        room.go('printer');
        room.set((s) => ({ printing: s.printing + 1 }));
      }}
      grow={1.04}
      position={L.cabinet}
      labelAt={[0, 1.3, 0]}
      marker={[0, 1.15, 0]}
    >
      <pointLight position={[-0.4, 1.6, 0.9]} color="#FFD3A0" intensity={2.2} distance={3.2} decay={1.5} />
      <mesh position={[0, 0.33, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 0.66, 0.52]} />
        <meshStandardMaterial color="#3A3878" roughness={0.7} />
      </mesh>
      {[0.18, 0.46].map((y) => (
        <group key={y}>
          <mesh position={[0, y, 0.262]}>
            <boxGeometry args={[0.74, 0.004, 0.004]} />
            <meshStandardMaterial color="#24224F" />
          </mesh>
          <mesh position={[0, y + 0.06, 0.27]}>
            <boxGeometry args={[0.14, 0.02, 0.02]} />
            <meshStandardMaterial color="#C9A227" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <group position={[0, 0.66, 0]}>
        <RoundedBox args={[0.46, 0.18, 0.36]} radius={0.02} position={[0, 0.09, 0]} castShadow>
          <meshStandardMaterial color="#E9E3D8" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 0.1, 0.18]}>
          <boxGeometry args={[0.34, 0.012, 0.01]} />
          <meshStandardMaterial color="#14132F" />
        </mesh>
        <mesh position={[0.17, 0.181, 0.1]}>
          <boxGeometry args={[0.02, 0.004, 0.02]} />
          <meshBasicMaterial ref={led} color="#3BFF9E" toneMapped={false} />
        </mesh>
        {/* paper tray at the back */}
        <mesh position={[0, 0.25, -0.16]} rotation={[-0.35, 0, 0]}>
          <boxGeometry args={[0.3, 0.2, 0.01]} />
          <meshStandardMaterial color="#D8D1C4" />
        </mesh>
        {/* the CV coming out */}
        <group ref={paper} position={[0, 0.105, -0.12]}>
          <mesh rotation={[-Math.PI / 2 + 0.08, 0, 0]} castShadow>
            <planeGeometry args={[0.21, 0.27]} />
            <meshStandardMaterial map={cv} side={THREE.DoubleSide} roughness={0.9} />
          </mesh>
        </group>
      </group>
    </Hot>
  );
}

/* ---------- PC tower with RGB fans: click for turbo ---------- */
export function Tower() {
  const fans = useRef<THREE.Group[]>([]);
  const rings = useRef<THREE.MeshBasicMaterial[]>([]);
  const strip = useRef<THREE.MeshBasicMaterial>(null);
  const turbo = useRef(0);
  const reduced = useRoom((s) => s.reduced);
  useFrame(({ clock }, dt) => {
    turbo.current = damp(turbo.current, 0, 0.8, dt);
    const speed = reduced ? 0 : 4 + turbo.current * 30;
    fans.current.forEach((f, i) => {
      if (f) f.rotation.z -= dt * speed * (1 + i * 0.1);
    });
    const hue = (clock.elapsedTime * 0.08) % 1;
    rings.current.forEach((m, i) => m && m.color.setHSL((hue + i * 0.12) % 1, 0.9, 0.6));
    strip.current?.color.setHSL((hue + 0.5) % 1, 0.9, 0.6);
  });
  return (
    <Hot id="tower" label="Turbo" onSelect={() => (turbo.current = 1)} grow={1.03} position={L.tower} labelAt={[0, 0.75, 0.2]}>
      <RoundedBox args={[0.26, 0.54, 0.5]} radius={0.015} position={[0, 0.27, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#14132F" metalness={0.5} roughness={0.35} />
      </RoundedBox>
      {/* glass side */}
      <mesh position={[0.131, 0.27, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.44, 0.48]} />
        <meshStandardMaterial color="#5FE0C8" transparent opacity={0.12} roughness={0.05} metalness={0.2} />
      </mesh>
      <mesh position={[0.06, 0.27, -0.05]}>
        <boxGeometry args={[0.03, 0.1, 0.28]} />
        <meshStandardMaterial color="#25235A" />
      </mesh>
      <mesh position={[0.09, 0.32, -0.05]}>
        <boxGeometry args={[0.004, 0.012, 0.26]} />
        <meshBasicMaterial ref={strip} toneMapped={false} />
      </mesh>
      {[0.14, 0.27, 0.4].map((y, i) => (
        <group key={y} position={[0, y, 0.252]}>
          <mesh>
            <torusGeometry args={[0.055, 0.006, 8, 32]} />
            <meshBasicMaterial ref={(m) => { if (m) rings.current[i] = m; }} toneMapped={false} />
          </mesh>
          <group ref={(g) => { if (g) fans.current[i] = g; }}>
            {Array.from({ length: 5 }, (_, k) => (
              <mesh key={k} rotation={[0, 0, (k / 5) * Math.PI * 2]} position={[0, 0, -0.004]}>
                <boxGeometry args={[0.012, 0.09, 0.004]} />
                <meshStandardMaterial color="#2B2966" />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </Hot>
  );
}

/* ---------- String lights along the back wall, twinkling ---------- */
export function StringLights() {
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const n = 46;
  const reduced = useRoom((s) => s.reduced);
  const colors = useMemo(() => ['#FFB03B', '#FF5C8C', '#5FE0C8', '#FFE2A8', '#8FA4FF'].map((c) => new THREE.Color(c)), []);
  const pts = useMemo(() => {
    const out: THREE.Vector3[] = [];
    const swags = 4;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const x = -4.3 + u * 8.7;
      const local = (u * swags) % 1;
      const y = 2.78 - Math.sin(local * Math.PI) * 0.22;
      out.push(new THREE.Vector3(x, y, L.backWall + 0.06));
    }
    return out;
  }, []);
  const wire = useMemo(() => new THREE.BufferGeometry().setFromPoints(pts), [pts]);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const c = useMemo(() => new THREE.Color(), []);
  useEffect(() => {
    const m = bulbs.current;
    if (!m) return;
    pts.forEach((p, i) => {
      tmp.position.copy(p).add(new THREE.Vector3(0, -0.03, 0));
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      m.setColorAt(i, colors[i % colors.length]);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [pts, tmp, colors]);
  useFrame(({ clock }) => {
    const m = bulbs.current;
    if (!m || reduced) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const k = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7) * Math.sin(t * 0.7 + i);
      m.setColorAt(i, c.copy(colors[i % colors.length]).multiplyScalar(0.35 + k * 0.9));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group>
      <primitive object={new THREE.Line(wire, new THREE.LineBasicMaterial({ color: '#14132F' }))} />
      <instancedMesh ref={bulbs} args={[undefined, undefined, n]} raycast={() => null}>
        <sphereGeometry args={[0.028, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
