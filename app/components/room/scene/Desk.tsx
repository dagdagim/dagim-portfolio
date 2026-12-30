'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { DESK_TOP, L } from '../positions';
import { Hot, damp } from '../interact';
import { room, useRoom } from '../store';
import { makeBeam, makeCodeScreen, makeLogScreen, makePhoneScreen, makeSoftDot, type ScreenPreview, type SearchQuery } from '../textures';
import { featured, projects, type Project } from '../../../data/content';
import { MonitorOS, PhoneOS } from '../Screens';

const WOOD = '#8A5A3B';
const DARK = '#1E1C48';

export function Desk() {
  const led = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (led.current) led.current.color.setHSL((clock.elapsedTime * 0.04) % 1, 0.85, 0.6);
  });
  const [x, y, z] = L.desk.center;
  return (
    <group>
      <RoundedBox args={[L.desk.w, 0.05, L.desk.d]} radius={0.015} position={[x, y - 0.025, z]} castShadow receiveShadow>
        <meshStandardMaterial color={WOOD} roughness={0.55} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[x + s * (L.desk.w / 2 - 0.08), (y - 0.05) / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[0.06, y - 0.05, L.desk.d - 0.1]} />
          <meshStandardMaterial color={DARK} roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[x, 0.42, z - 0.4]}>
        <boxGeometry args={[L.desk.w - 0.2, 0.3, 0.02]} />
        <meshStandardMaterial color={DARK} roughness={0.7} />
      </mesh>
      {/* under-desk light strip */}
      <mesh position={[x, y - 0.055, z + L.desk.d / 2 - 0.04]}>
        <boxGeometry args={[L.desk.w - 0.2, 0.008, 0.012]} />
        <meshBasicMaterial ref={led} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- Searches the keyboard types ---------- */
const host = (p: Project) => (p.links[0]?.href ?? '').replace(/^https?:\/\//, '').replace(/\/$/, '');
const asResults = (list: Project[]) =>
  list.slice(0, 4).map((p) => ({ id: p.id, name: p.name, kind: p.kind, url: host(p), color: p.accent }));
const QUERIES: SearchQuery[] = [
  { q: 'dagim bekele projects', results: asResults(featured) },
  { q: 'flutter apps by dagim', results: asResults(projects.filter((p) => p.mobile)) },
  { q: 'who built geez bid?', results: asResults(projects.filter((p) => ['geezbid', 'tobiya', 'ekub'].includes(p.id))) },
  { q: 'hotel and hospital systems', results: asResults(projects.filter((p) => ['grandview', 'medicare', 'pharmacy'].includes(p.id))) },
  { q: 'chapa and telebirr payments', results: asResults(projects.filter((p) => p.skills.includes('chapa') || p.skills.includes('telebirr'))) },
];
/** Apps the monitor launches while the pointer is over it, Digital Ekub first. */
const PREVIEWS: ScreenPreview[] = ['ekub', 'player', 'geezbid', 'pharmacy', 'yabu', 'finish']
  .map((id) => projects.find((p) => p.id === id))
  .filter((p): p is Project => !!p && !!(p.phones?.[0] ?? p.shotM))
  .map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    url: host(p),
    color: p.accent,
    img: (p.phones?.[0] ?? p.shotM)!,
    cmd: `flutter run --release -t lib/${p.id}.dart`,
  }));

/** Characters of the current search typed so far (-1 when not typing), read by the keyboard. */
export const typing = { n: -1 };

/* ---------- Monitor ---------- */
export function Monitor({ compact }: { compact: boolean }) {
  const screen = useMemo(() => makeCodeScreen(PREVIEWS), []);
  const view = useRoom((s) => s.view);
  const arrived = useRoom((s) => s.arrived);
  const search = useRoom((s) => s.search);
  const seen = useRef(0);
  const now = useRef(0);
  useFrame(({ clock }) => {
    now.current = clock.elapsedTime;
    if (search !== seen.current) {
      seen.current = search;
      screen.search(QUERIES[(search - 1) % QUERIES.length], clock.elapsedTime);
    }
    typing.n = screen.typing(clock.elapsedTime);
    screen.preview(room.get().hovered === 'monitor' && view !== 'monitor', clock.elapsedTime);
    screen.update(clock.elapsedTime, view === 'overview');
  });
  useEffect(() => () => screen.texture.dispose(), [screen]);
  const { center, w, h } = L.screen;
  const showOS = view === 'monitor' && arrived && !compact;

  return (
    <Hot
      id="monitor"
      label="My projects"
      onSelect={() => {
        const pick = screen.pick(now.current);
        if (pick) room.open(pick);
        else room.go('monitor');
      }}
      grow={1.02}
      pivot={[center[0], DESK_TOP, center[2]]}
      labelAt={[center[0], center[1] + 0.48, center[2]]}
      marker={[center[0], center[1] + 0.42, center[2]]}
    >
      <RoundedBox args={[w + 0.07, h + 0.07, 0.04]} radius={0.012} position={[center[0], center[1], center[2] - 0.022]} castShadow>
        <meshStandardMaterial color="#141331" roughness={0.4} metalness={0.4} />
      </RoundedBox>
      <mesh position={[center[0], center[1], center[2] + 0.0005]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={screen.texture} toneMapped={false} />
      </mesh>
      {/* it hangs on the monitor arm from setup.glb */}
      {/* sticky notes */}
      <mesh position={[center[0] + w / 2 + 0.02, center[1] - 0.2, center[2] + 0.002]} rotation={[0, 0, 0.12]}>
        <planeGeometry args={[0.07, 0.07]} />
        <meshStandardMaterial color="#FFD166" />
      </mesh>
      <mesh position={[center[0] - w / 2 - 0.015, center[1] + 0.18, center[2] + 0.002]} rotation={[0, 0, -0.08]}>
        <planeGeometry args={[0.06, 0.06]} />
        <meshStandardMaterial color="#8EE3C8" />
      </mesh>
      <pointLight position={[center[0], center[1], center[2] + 0.35]} color="#7FD1FF" intensity={0.9} distance={2.2} />
      {showOS && (
        <Html
          transform
          position={[center[0], center[1], center[2] + 0.002]}
          distanceFactor={(400 * w) / 1280}
          className="os-wrap"
          zIndexRange={[30, 20]}
        >
          <MonitorOS />
        </Html>
      )}
    </Hot>
  );
}

/* ---------- Keyboard that types by itself ---------- */
export function Keyboard() {
  const cols = 15, rows = 5;
  const keys = useRef<THREE.InstancedMesh>(null);
  const press = useMemo(() => new Float32Array(cols * rows), []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const reduced = useRoom((s) => s.reduced);
  const last = useRef(0);
  const lastTyped = useRef(-1);

  useEffect(() => {
    const m = keys.current;
    if (!m) return;
    const c = new THREE.Color();
    for (let i = 0; i < cols * rows; i++) {
      const accent = i === 0 || i === cols * 2 - 1 || i === cols * 4 + 7;
      m.setColorAt(i, c.set(accent ? '#FFB03B' : i % 7 === 3 ? '#3A377A' : '#2B2966'));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);

  useFrame(({ clock }, dt) => {
    const m = keys.current;
    if (!m) return;
    if (typing.n >= 0 && typing.n !== lastTyped.current) {
      // a real search is being typed: one key per letter
      lastTyped.current = typing.n;
      press[cols + Math.floor(Math.random() * cols * 2)] = 1.4;
      if (typing.n % 5 === 4) press[cols * 4 + 7] = 1.4;
    } else if (typing.n < 0 && !reduced && clock.elapsedTime - last.current > 0.11) {
      last.current = clock.elapsedTime;
      press[Math.floor(Math.random() * cols * 4)] = 0.7;
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        press[i] = Math.max(0, press[i] - dt * 9);
        tmp.position.set((c - (cols - 1) / 2) * 0.037, 0.022 - Math.min(1, press[i]) * 0.007, (r - (rows - 1) / 2) * 0.034);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <Hot
      id="keyboard"
      label="Type a search"
      onSelect={() => {
        room.set((s) => ({ search: s.search + 1 }));
        room.go('desk');
      }}
      grow={1.06}
      position={L.keyboard}
      labelAt={[0, 0.16, 0]}
      marker={[0, 0.12, 0]}
    >
      <RoundedBox args={[0.6, 0.022, 0.19]} radius={0.008} position={[0, 0.011, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#15143A" roughness={0.5} />
      </RoundedBox>
      <instancedMesh ref={keys} args={[undefined, undefined, cols * rows]} castShadow>
        <boxGeometry args={[0.031, 0.012, 0.029]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
      {/* mouse and pad */}
      <mesh position={[0.55, 0.002, 0.02]} receiveShadow>
        <boxGeometry args={[0.26, 0.004, 0.22]} />
        <meshStandardMaterial color="#25235A" roughness={0.9} />
      </mesh>
      <mesh position={[0.55, 0.018, 0.03]} scale={[0.032, 0.018, 0.052]} castShadow>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#F1E8D8" roughness={0.35} />
      </mesh>
    </Hot>
  );
}

/* ---------- Phone: lies on the desk, stands up when you pick it ---------- */
export function Phone({ compact }: { compact: boolean }) {
  const g = useRef<THREE.Group>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const lock = useMemo(() => makePhoneScreen(), []);
  const view = useRoom((s) => s.view);
  const arrived = useRoom((s) => s.arrived);
  const up = view === 'phone';
  const flat = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.35)), []);
  const stand = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0, 0)), []);
  const flatPos = useMemo(() => new THREE.Vector3(L.phone[0], DESK_TOP + 0.005, L.phone[2]), []);
  const upPos = useMemo(() => new THREE.Vector3(...L.phoneUp), []);

  useEffect(() => {
    const id = setInterval(() => lock.redraw(), 30000);
    return () => clearInterval(id);
  }, [lock]);

  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    const k = 1 - Math.exp(-6 * dt);
    g.current.position.lerp(up ? upPos : flatPos, k);
    g.current.quaternion.slerp(up ? stand : flat, k);
    if (glow.current) {
      const pulse = Math.max(0, Math.sin(clock.elapsedTime * 1.3)) ** 8;
      glow.current.color.setScalar(0.75 + pulse * 0.4);
    }
  });

  const { w, h } = L.phoneScreen;
  return (
    <Hot id="phone" label="My Flutter apps" onSelect={() => room.go('phone')} grow={1.12} pivot={L.phone} labelAt={[L.phone[0], DESK_TOP + 0.2, L.phone[2]]} marker={[L.phone[0], DESK_TOP + 0.14, L.phone[2]]}>
      <group ref={g} position={flatPos} quaternion={flat}>
        <RoundedBox args={[w + 0.008, h + 0.01, 0.008]} radius={0.003} castShadow>
          <meshStandardMaterial color="#0F0E24" metalness={0.5} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.0042]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial ref={glow} map={lock.texture} toneMapped={false} />
        </mesh>
        {up && arrived && !compact && (
          <Html transform position={[0, 0, 0.0046]} distanceFactor={(400 * w) / 360} className="os-wrap" zIndexRange={[30, 20]}>
            <PhoneOS />
          </Html>
        )}
      </group>
    </Hot>
  );
}

/* ---------- Coffee ceremony: jebena, cini cups, incense ---------- */
function Steam({ position, count = 6, color = '#ffffff', rise = 0.22, spread = 0.02, size = 0.05 }: { position: [number, number, number]; count?: number; color?: string; rise?: number; spread?: number; size?: number }) {
  const dot = useMemo(() => makeSoftDot(), []);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => i / count), [count]);
  const reduced = useRoom((s) => s.reduced);
  useFrame(({ clock }) => {
    seeds.forEach((s0, i) => {
      const sp = refs.current[i];
      if (!sp) return;
      const t = reduced ? s0 : (clock.elapsedTime * 0.35 + s0) % 1;
      sp.position.set(Math.sin(t * 9 + i) * spread * (0.4 + t), t * rise, Math.cos(t * 7 + i) * spread * 0.5);
      sp.scale.setScalar(size * (0.5 + t * 1.2));
      (sp.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.35;
    });
  });
  return (
    <group position={position}>
      {seeds.map((_, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el; }} raycast={() => null}>
          <spriteMaterial map={dot} color={color} transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </group>
  );
}

function Grass({ y }: { y: number }) {
  const blades = useMemo(
    () => Array.from({ length: 70 }, (_, i) => {
      const a = i * 2.39996, r = 0.12 + ((i * 53) % 100) / 100 * 0.32;
      return { x: 0.07 + Math.cos(a) * r, z: 0.04 + Math.sin(a) * r, h: 0.04 + ((i * 31) % 10) / 180, rot: a, tilt: 0.3 + ((i * 7) % 5) / 10 };
    }),
    [],
  );
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.07, 0, 0.04]} receiveShadow>
        <circleGeometry args={[0.46, 40]} />
        <meshStandardMaterial color="#2F7D4F" roughness={1} />
      </mesh>
      <instancedMesh
        ref={(m) => {
          if (!m) return;
          const o = new THREE.Object3D(), c = new THREE.Color();
          blades.forEach((b, i) => {
            o.position.set(b.x, b.h / 2, b.z);
            o.rotation.set(b.tilt * Math.sin(b.rot), b.rot, b.tilt * Math.cos(b.rot));
            o.scale.set(1, b.h, 0.3);
            o.updateMatrix();
            m.setMatrixAt(i, o.matrix);
            m.setColorAt(i, c.set(i % 3 ? '#3E9C5E' : '#5DB36F'));
          });
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
          m.computeBoundingSphere();
        }}
        args={[undefined, undefined, blades.length]}
      >
        <coneGeometry args={[0.008, 1, 3]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
    </group>
  );
}

export function Coffee() {
  const jebena = useMemo(() => {
    const pts = [
      [0, 0], [0.05, 0.004], [0.078, 0.03], [0.086, 0.062], [0.078, 0.095], [0.05, 0.12],
      [0.024, 0.135], [0.019, 0.17], [0.018, 0.215], [0.026, 0.232], [0.024, 0.24], [0, 0.24],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const [x, y, z] = L.coffee;
  return (
    <Hot id="coffee" label="About me, over buna" onSelect={() => room.go('coffee')} grow={1.08} pivot={L.coffee} labelAt={[x, y + 0.5, z]} marker={[x + 0.05, y + 0.42, z]}>
      <group position={[x, y, z]}>
        {/* the low table, on a bed of fresh grass as in a coffee ceremony */}
        <mesh position={[0.07, -0.02, 0.04]} castShadow receiveShadow>
          <cylinderGeometry args={[0.27, 0.25, 0.04, 40]} />
          <meshStandardMaterial color="#6B4630" roughness={0.6} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0.07 + Math.cos((i / 3) * Math.PI * 2) * 0.17, -y / 2, 0.04 + Math.sin((i / 3) * Math.PI * 2) * 0.17]} castShadow>
            <cylinderGeometry args={[0.022, 0.018, y - 0.04, 10]} />
            <meshStandardMaterial color="#5E3A22" roughness={0.6} />
          </mesh>
        ))}
        <Grass y={-y + 0.006} />
        <pointLight position={[0.1, 0.45, 0.3]} color="#FFB870" intensity={1.4} distance={1.6} decay={1.4} />
        {/* rekebot (the little tray-table for the cups) */}
        <mesh position={[0.07, 0.012, 0.04]} castShadow receiveShadow>
          <cylinderGeometry args={[0.15, 0.15, 0.024, 40]} />
          <meshStandardMaterial color="#5E3A22" roughness={0.6} />
        </mesh>
        <mesh position={[0.07, 0.025, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.12, 0.135, 40]} />
          <meshBasicMaterial color="#FFB03B" />
        </mesh>
        {[[0.02, 0.09], [0.11, 0.1], [0.14, 0.02], [0.05, 0.0]].map(([cx, cz], i) => (
          <group key={i} position={[cx, 0.024, cz]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.02, 0.015, 0.032, 20]} />
              <meshStandardMaterial color="#FBF7EE" roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.008, 0]}>
              <cylinderGeometry args={[0.0205, 0.0205, 0.006, 20]} />
              <meshStandardMaterial color="#3C6FD1" />
            </mesh>
            <mesh position={[0, 0.0155, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.018, 20]} />
              <meshStandardMaterial color="#3B2012" roughness={0.2} />
            </mesh>
          </group>
        ))}
        <Steam position={[0.11, 0.06, 0.1]} />
        <Steam position={[0.02, 0.06, 0.09]} count={4} />
        {/* jebena */}
        <group position={[-0.12, 0, -0.06]}>
          <mesh geometry={jebena} castShadow>
            <meshStandardMaterial color="#231510" roughness={0.45} metalness={0.05} />
          </mesh>
          <mesh position={[0.075, 0.09, 0]} rotation={[0, 0, -0.75]} castShadow>
            <cylinderGeometry args={[0.006, 0.011, 0.11, 12]} />
            <meshStandardMaterial color="#231510" roughness={0.45} />
          </mesh>
          <mesh position={[-0.05, 0.15, 0]} rotation={[0, 0, 0.3]} castShadow>
            <torusGeometry args={[0.045, 0.007, 8, 24, Math.PI * 1.1]} />
            <meshStandardMaterial color="#231510" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.255, 0]}>
            <coneGeometry args={[0.022, 0.05, 10]} />
            <meshStandardMaterial color="#C9A25E" roughness={0.9} />
          </mesh>
        </group>
        {/* incense burner */}
        <group position={[0.26, 0, -0.08]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.03, 0.022, 0.05, 16]} />
            <meshStandardMaterial color="#5E3A22" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.026, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.004, 10]} />
            <meshBasicMaterial color="#FF7A3B" toneMapped={false} />
          </mesh>
          <Steam position={[0, 0.03, 0]} count={9} color="#C9C2E8" rise={0.5} spread={0.05} size={0.06} />
        </group>
      </group>
    </Hot>
  );
}

const DESK = '/models/desk.glb';
useGLTF.preload(DESK);

/** Lamp and mug, modelled in Blender (blender/build_models.py). */
function useDeskModels() {
  const { nodes } = useGLTF(DESK);
  return useMemo(() => {
    const n = nodes as Record<string, THREE.Object3D>;
    Object.values(n).forEach((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // the shade sits in the code's head group, which already carries the tilt
    n.LampHeadMesh.position.set(0, 0, 0);
    n.LampHeadMesh.rotation.set(0, 0, 0);
    n.MugMesh.position.set(0, 0, 0);
    return { arm: n.LampArmMesh, shade: n.LampHeadMesh, mug: n.MugMesh };
  }, [nodes]);
}

/* ---------- Desk lamp: click to switch. It flickers on, glows, throws a cone and a few sparks ---------- */
const SPARKS = 16;
const FLICKER = [0.15, 0.9, 0.05, 0.7, 0.2, 1, 0.85, 1];

export function Lamp() {
  const model = useDeskModels();
  const on = useRoom((s) => s.lampOn);
  const flips = useRoom((s) => s.lampFlips);
  const reduced = useRoom((s) => s.reduced);
  const light = useRef<THREE.SpotLight>(null);
  const bulb = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.Sprite>(null);
  const cone = useRef<THREE.MeshBasicMaterial>(null);
  const head = useRef<THREE.Group>(null);
  const sparks = useRef<(THREE.Sprite | null)[]>([]);
  const vel = useMemo(() => Array.from({ length: SPARKS }, () => new THREE.Vector3()), []);
  const dot = useMemo(() => makeSoftDot(), []);
  const beam = useMemo(() => makeBeam(), []);
  const target = useMemo(() => new THREE.Object3D(), []);
  const flipAt = useRef(-10);
  const frame = useRef(0);
  const level = useRef(1);
  const warm = useMemo(() => new THREE.Color('#E8C98A'), []);
  const ember = useMemo(() => new THREE.Color('#FF7A2E'), []);
  const dark = useMemo(() => new THREE.Color('#3A2A20'), []);
  const [x, y, z] = L.lamp;

  useEffect(() => {
    if (!flips) return;
    flipAt.current = performance.now() / 1000;
    if (!room.get().lampOn) return;
    vel.forEach((v) => v.set((Math.random() - 0.5) * 1.4, Math.random() * 1.1 + 0.2, (Math.random() - 0.2) * 1.2));
    sparks.current.forEach((sp) => sp?.position.set(0, -0.03, 0));
  }, [flips, vel]);

  useFrame((_, dt) => {
    const since = performance.now() / 1000 - flipAt.current;
    let want = on ? 1 : 0;
    if (on && !reduced && since < 0.8) want = FLICKER[Math.min(FLICKER.length - 1, Math.floor(since * 10))];
    level.current = on && since < 0.8 && !reduced ? want : damp(level.current, want, on ? 10 : 2.2, dt);
    const l = level.current;
    if (light.current) {
      light.current.intensity = l * 7.5;
      // what stands under the lamp hardly moves: refresh its shadow every sixth frame
      light.current.shadow.autoUpdate = false;
      if (frame.current++ % 6 === 0) light.current.shadow.needsUpdate = true;
    }
    if (bulb.current) {
      // the filament cools from white through orange when it goes off
      if (on) bulb.current.color.copy(dark).lerp(warm, l).multiplyScalar(1 + l * 0.6);
      else bulb.current.color.copy(dark).lerp(ember, Math.min(1, l * 1.6)).multiplyScalar(1 + l);
    }
    if (halo.current) {
      halo.current.scale.setScalar(0.12 + l * 0.32);
      (halo.current.material as THREE.SpriteMaterial).opacity = l * 0.85;
    }
    if (cone.current) cone.current.opacity = l * 0.13;
    if (head.current) head.current.rotation.x = 0.25 + (reduced ? 0 : Math.sin(since * 22) * Math.exp(-since * 5) * 0.22);
    sparks.current.forEach((sp, i) => {
      if (!sp) return;
      const alive = on && !reduced && since < 1.3;
      sp.visible = alive;
      if (!alive) return;
      vel[i].y -= dt * 2.4;
      sp.position.addScaledVector(vel[i], dt * 0.35);
      sp.scale.setScalar(0.03 * (1 - since / 1.3) + 0.005);
      (sp.material as THREE.SpriteMaterial).opacity = 1 - since / 1.3;
    });
  });

  return (
    <Hot
      id="lamp"
      label={on ? 'Switch the lamp off' : 'Switch the lamp on'}
      onSelect={() => room.set((s) => ({ lampOn: !s.lampOn, lampFlips: s.lampFlips + 1 }))}
      grow={1.04}
      pivot={L.lamp}
      labelAt={[x + 0.2, y + 0.75, z + 0.2]}
      marker={[x + 0.36, y + 0.68, z + 0.22]}
    >
      <group position={[x, y, z]}>
        <primitive object={model.arm} />
        <group position={[0.36, 0.5, 0.22]} rotation={[0, 0, -0.5]}>
          <group ref={head} rotation={[0.25, 0, 0]}>
            <primitive object={model.shade} />
            <mesh position={[0, -0.03, 0]}>
              <sphereGeometry args={[0.032, 16, 12]} />
              <meshBasicMaterial ref={bulb} color="#FFE2A8" toneMapped={false} />
            </mesh>
            <sprite ref={halo} position={[0, -0.05, 0]} raycast={() => null}>
              <spriteMaterial map={dot} color="#D9B26F" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </sprite>
            {/* the visible cone of light */}
            <mesh position={[0, -0.42, 0]} raycast={() => null}>
              <coneGeometry args={[0.42, 0.72, 32, 1, true]} />
              <meshBasicMaterial ref={cone} map={beam} color="#D9B26F" transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            {Array.from({ length: SPARKS }, (_, i) => (
              <sprite key={i} ref={(el) => { sparks.current[i] = el; }} visible={false} raycast={() => null}>
                <spriteMaterial map={dot} color={i % 3 ? '#FFD58A' : '#FFFFFF'} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
              </sprite>
            ))}
          </group>
        </group>
        <primitive object={target} position={[0.75, -0.05, 0.45]} />
        <spotLight
          ref={light}
          position={[0.38, 0.46, 0.24]}
          target={target}
          angle={0.85}
          penumbra={0.65}
          distance={4}
          decay={1.6}
          color="#D9B26F"
          intensity={7}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0006}
        />
      </group>
    </Hot>
  );
}

/* ---------- A mug of buna on the desk ---------- */
export function Mug() {
  const model = useDeskModels();
  const [x, y, z] = L.mug;
  return (
    <group position={[x, y, z]} rotation={[0, 0.6, 0]}>
      <primitive object={model.mug} />
      <Steam position={[0, 0.09, 0]} count={5} rise={0.18} size={0.04} />
    </group>
  );
}

/* ---------- Snake plant ---------- */
export function Plant() {
  const leaves = useRef<THREE.Group>(null);
  const reduced = useRoom((s) => s.reduced);
  const blades = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, h: 0.22 + ((i * 37) % 10) / 60, lean: 0.1 + ((i * 13) % 7) / 40 })),
    [],
  );
  useFrame(({ clock }) => {
    if (!leaves.current || reduced) return;
    leaves.current.children.forEach((c, i) => {
      c.rotation.z = blades[i].lean * Math.cos(blades[i].a) + Math.sin(clock.elapsedTime * 1.2 + i) * 0.03;
    });
  });
  return (
    <group position={L.plant}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.06, 0.12, 24]} />
        <meshStandardMaterial color="#F1E8D8" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.0755, 0.0755, 0.02, 24]} />
        <meshStandardMaterial color="#2E9A6E" />
      </mesh>
      <group ref={leaves} position={[0, 0.11, 0]}>
        {blades.map((b, i) => (
          <mesh key={i} position={[Math.cos(b.a) * 0.025, b.h / 2, Math.sin(b.a) * 0.025]} rotation={[b.lean * Math.sin(b.a), b.a, b.lean * Math.cos(b.a)]} scale={[1, 1, 0.25]} castShadow>
            <coneGeometry args={[0.022, b.h, 6]} />
            <meshStandardMaterial color={i % 2 ? '#2F7D4F' : '#3E9C5E'} roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ---------- Letters: contact ---------- */
export function Letters() {
  const flap = useRef<THREE.Mesh>(null);
  const hovered = useRoom((s) => s.hovered === 'mail' || s.view === 'mail');
  useFrame((_, dt) => {
    if (flap.current) flap.current.rotation.x = damp(flap.current.rotation.x, hovered ? -2.4 : -0.02, 8, dt);
  });
  const [x, y, z] = L.mail;
  return (
    <Hot id="mail" label="Write to me" onSelect={() => room.go('mail')} grow={1.1} pivot={L.mail} labelAt={[x, y + 0.26, z]} marker={[x, y + 0.2, z]}>
      <group position={[x, y, z]} rotation={[0, -0.25, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[i * 0.006, 0.004 + i * 0.007, i * -0.004]} rotation={[0, i * 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.2, 0.006, 0.13]} />
            <meshStandardMaterial color={i === 2 ? '#FBF5E8' : '#E9DDC5'} roughness={0.85} />
          </mesh>
        ))}
        <group position={[0.012, 0.022, -0.069]}>
          <mesh ref={flap} rotation={[-0.02, 0, 0]}>
            <shapeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(-0.1, 0); s.lineTo(0.1, 0); s.lineTo(0, -0.075); s.closePath(); return s; })()]} />
            <meshStandardMaterial color="#F4EAD5" side={THREE.DoubleSide} roughness={0.85} />
          </mesh>
        </group>
        <mesh position={[0.012, 0.026, -0.005]}>
          <cylinderGeometry args={[0.014, 0.014, 0.006, 18]} />
          <meshStandardMaterial color="#C8452F" roughness={0.4} />
        </mesh>
      </group>
    </Hot>
  );
}

const SETUP = '/models/setup.glb';
useGLTF.preload(SETUP);

/** The rest of a developer's desk, modelled in Blender: mat, monitor arm, light bar, a portrait
 *  second screen with logs scrolling, a laptop running Digital Ekub, and a headphone stand. */
export function Setup() {
  const { nodes } = useGLTF(SETUP);
  const side = useMemo(() => makeLogScreen(), []);
  const ekub = useTexture('/img/work/ekub-p1.webp');
  const parts = useMemo(() => {
    const n = nodes as Record<string, THREE.Object3D>;
    Object.values(n).forEach((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    ekub.colorSpace = THREE.SRGBColorSpace;
    ekub.flipY = false; // glTF UVs
    side.texture.flipY = false;
    const screen = (name: string, map: THREE.Texture) => {
      const m = n[name] as THREE.Mesh | undefined;
      if (m) m.material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    };
    screen('Monitor2Screen', side.texture);
    screen('LaptopScreen', ekub);
    return ['DeskMat', 'MonitorArm', 'LightBar', 'Monitor2', 'Laptop', 'HeadphoneStand'].map((k) => n[k]).filter(Boolean);
  }, [nodes, side, ekub]);
  useFrame(({ clock }) => side.update(clock.elapsedTime));
  useEffect(() => () => side.texture.dispose(), [side]);
  return (
    <group>
      {parts.map((o) => (
        <primitive key={o.uuid} object={o} />
      ))}
    </group>
  );
}
