'use client';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { L, ROOM } from '../positions';
import { Hot, damp } from '../interact';
import { sky, useRoom } from '../store';
import { fontFamily, makeSoftDot } from '../textures';
import { mats } from './Sky';

/* The right wall, the front wall and the ceiling. They are one-sided: solid from inside the room,
   invisible from outside, so the camera can still fly in from above behind the splash screen. */

const { x0, x1, z0, z1, h: H } = ROOM;
const W = x1 - x0, D = z1 - z0, CX = (x0 + x1) / 2, CZ = (z0 + z1) / 2;
const oak = new THREE.MeshStandardMaterial({ color: '#7A5233', roughness: 0.7 });
const brass = new THREE.MeshStandardMaterial({ color: '#D9B26F', metalness: 0.75, roughness: 0.35 });

/** Shown only from inside: behind the splash screen the walls are see-through, and what hangs on them would float. */
function Indoors({ behind, children }: { behind: 'ceiling' | 'right'; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const frames = useRef(0);
  useFrame(({ camera }) => {
    if (!g.current) return;
    // drawn for the first frames, under the loading picture, so nothing has to be prepared when the visitor flies in
    const inside = behind === 'ceiling' ? camera.position.y < H : camera.position.x < x1;
    g.current.visible = ++frames.current < 4 || inside;
  });
  return <group ref={g}>{children}</group>;
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const DYES = ['#C8452F', '#D9B26F', '#2E7D5B', '#2B3A67', '#8E2F4F'];

/** Coiled grass basketwork: rings of straw with dyed diamonds, as on a sefed. */
function weave(ctx: CanvasRenderingContext2D, size: number, dyes: string[], petals: number) {
  const c = size / 2, rings = 26;
  for (let r = rings; r > 0; r--) {
    const steps = petals * 16;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2, wave = Math.abs(((i / 16) % 1) - 0.5) * 2;
      const band = Math.floor((r + wave * 6) / 4);
      ctx.fillStyle = band % 2 ? dyes[(band >> 1) % dyes.length] : '#E8D3A2';
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, (r / rings) * c, a, a + (Math.PI * 2) / steps + 0.01);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,35,15,0.35)';
    ctx.lineWidth = size / 260;
    ctx.beginPath();
    ctx.arc(c, c, (r / rings) * c, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/* ---------- Ceiling ---------- */
function Ceiling() {
  const rose = useMemo(
    () =>
      canvas(512, 512, (ctx) => {
        ctx.translate(256, 256);
        const ring = (r: number, w: number, color: string) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        };
        ring(248, 8, '#2F4A3F');
        ring(234, 3, '#D9B26F');
        for (let i = 0; i < 24; i++) {
          ctx.save();
          ctx.rotate((i / 24) * Math.PI * 2);
          ctx.fillStyle = ['#C8452F', '#D9B26F', '#2B3A67'][i % 3];
          ctx.beginPath();
          ctx.moveTo(0, -226), ctx.lineTo(18, -202), ctx.lineTo(0, -178), ctx.lineTo(-18, -202);
          ctx.fill();
          ctx.restore();
        }
        ring(168, 5, '#2F4A3F');
        for (let i = 0; i < 12; i++) {
          ctx.save();
          ctx.rotate((i / 12) * Math.PI * 2);
          ctx.fillStyle = i % 2 ? '#2F4A3F' : '#D9B26F';
          ctx.beginPath();
          ctx.moveTo(0, -60);
          ctx.quadraticCurveTo(34, -112, 0, -160);
          ctx.quadraticCurveTo(-34, -112, 0, -60);
          ctx.fill();
          ctx.restore();
        }
        ring(50, 6, '#C8452F');
      }),
    [],
  );
  const beams = [-2.5, -1.27, 0.87, 2.1, 3.3];
  return (
    <group>
      <mesh position={[CX, H, CZ]} rotation={[Math.PI / 2, 0, 0]} receiveShadow castShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#EDE6D6" roughness={0.95} />
      </mesh>
      <Indoors behind="ceiling">
        {beams.map((z) => (
          <mesh key={z} position={[CX, H - 0.07, z]} material={oak}>
            <boxGeometry args={[W, 0.14, 0.13]} />
          </mesh>
        ))}
        <mesh position={[L.pendant[0], H - 0.004, L.pendant[2]]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.95, 56]} />
          <meshStandardMaterial map={rose} transparent roughness={0.95} />
        </mesh>
      </Indoors>
    </group>
  );
}

/* ---------- Pendant lamp shaped like a mesob, the woven basket table ---------- */
function Pendant() {
  const [on, setOn] = useState(true);
  const reduced = useRoom((s) => s.reduced);
  const swing = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const shade = useRef<THREE.MeshStandardMaterial>(null);
  const bulb = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);
  const level = useRef(1);
  const flipped = useRef(-10);
  const dot = useMemo(() => makeSoftDot(), []);
  const geo = useMemo(
    () =>
      new THREE.LatheGeometry(
        [[0.035, 0.36], [0.06, 0.34], [0.085, 0.29], [0.13, 0.24], [0.21, 0.17], [0.29, 0.08], [0.335, 0], [0.345, -0.03], [0.335, -0.035]].map(
          ([r, y]) => new THREE.Vector2(r, y),
        ),
        48,
      ),
    [],
  );
  const map = useMemo(() => {
    const t = canvas(1024, 256, (ctx) => {
      const rows = 26, cols = 192;
      for (let r = 0; r < rows; r++)
        for (let i = 0; i < cols; i++) {
          const d = Math.abs(((i / 16) % 1) - 0.5) * 2;
          const band = Math.floor((r + d * 7) / 4);
          ctx.fillStyle = band % 2 ? DYES[(band >> 1) % DYES.length] : '#EBD7A8';
          ctx.fillRect((i * 1024) / cols, (r * 256) / rows, 1024 / cols + 1, 256 / rows + 1);
          ctx.fillStyle = 'rgba(60,35,15,0.28)';
          ctx.fillRect((i * 1024) / cols, (r * 256) / rows, 1, 256 / rows);
          ctx.fillRect((i * 1024) / cols, (r * 256) / rows, 1024 / cols + 1, 1.5);
        }
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }, []);
  useFrame(({ clock }, dt) => {
    level.current = damp(level.current, on ? 1 : 0, 7, dt);
    const l = level.current, night = 1 - THREE.MathUtils.smoothstep(sky.t, 0.15, 0.6);
    if (light.current) light.current.intensity = l * (2.2 + night * 3.4);
    if (shade.current) shade.current.emissiveIntensity = l * (0.35 + night * 0.35);
    if (bulb.current) bulb.current.color.set('#4A3B2A').lerp(WARM, l);
    if (halo.current) halo.current.opacity = l * (0.25 + night * 0.35);
    if (swing.current && !reduced) {
      const since = performance.now() / 1000 - flipped.current;
      swing.current.rotation.z = Math.sin(clock.elapsedTime * 0.8) * 0.012 + Math.sin(since * 5) * Math.exp(-since * 1.2) * 0.09;
      swing.current.rotation.x = Math.cos(clock.elapsedTime * 0.63) * 0.01;
    }
  });
  const drop = H - L.pendant[1];
  return (
    <group position={[L.pendant[0], H, L.pendant[2]]}>
      <mesh position={[0, -0.02, 0]} material={brass}>
        <cylinderGeometry args={[0.07, 0.085, 0.04, 24]} />
      </mesh>
      <group ref={swing}>
        <Indoors behind="ceiling">
          <mesh position={[0, -(drop - 0.36) / 2, 0]}>
            <cylinderGeometry args={[0.006, 0.006, drop - 0.36, 6]} />
            <meshStandardMaterial color="#2A211A" roughness={0.8} />
          </mesh>
          <Hot
            id="pendant"
            label={on ? 'Switch the ceiling lamp off' : 'Switch the ceiling lamp on'}
            onSelect={() => {
              flipped.current = performance.now() / 1000;
              setOn((v) => !v);
            }}
            grow={1.04}
            position={[0, -drop, 0]}
            labelAt={[0, 0.5, 0]}
          >
            <mesh geometry={geo}>
              <meshStandardMaterial ref={shade} map={map} emissive="#FFD28A" emissiveMap={map} side={THREE.DoubleSide} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.37, 0]} material={brass}>
              <cylinderGeometry args={[0.03, 0.04, 0.05, 20]} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <sphereGeometry args={[0.07, 20, 14]} />
              <meshBasicMaterial ref={bulb} toneMapped={false} />
            </mesh>
            <sprite position={[0, 0.03, 0]} scale={0.95} raycast={() => null}>
              <spriteMaterial ref={halo} map={dot} color="#FFD28A" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </Hot>
        </Indoors>
        <pointLight ref={light} position={[0, -drop - 0.12, 0]} color="#FFD9A0" distance={7} decay={1.5} />
      </group>
    </group>
  );
}
const WARM = new THREE.Color('#FFE9C4');

/* ---------- Ethiopia in brass pins, Addis Ababa lit ---------- */
// country outline, longitude and latitude (Natural Earth 1:110m, public domain)
const OUTLINE: [number, number][] = [
  [47.79, 8.0], [44.96, 5.0], [43.66, 4.96], [42.77, 4.25], [42.13, 4.23], [41.86, 3.92], [41.17, 3.92], [40.77, 4.26], [39.85, 3.84], [39.56, 3.42],
  [38.89, 3.5], [38.67, 3.62], [38.12, 3.6], [36.86, 4.45], [36.16, 4.45], [35.82, 4.78], [35.82, 5.34], [35.3, 5.51], [34.71, 6.59], [34.25, 6.83],
  [34.08, 7.23], [33.57, 7.71], [32.95, 7.78], [33.29, 8.35], [33.83, 8.38], [33.97, 8.68], [33.96, 9.58], [34.26, 10.63], [34.73, 10.91], [34.83, 11.32],
  [35.26, 12.08], [35.86, 12.58], [36.27, 13.56], [36.43, 14.42], [37.59, 14.21], [37.91, 14.96], [38.51, 14.51], [39.1, 14.74], [39.34, 14.53], [40.03, 14.52],
  [40.9, 14.12], [41.16, 13.77], [41.6, 13.45], [42.01, 12.87], [42.35, 12.54], [42.0, 12.1], [41.66, 11.63], [41.74, 11.36], [41.76, 11.05], [42.31, 11.03],
  [42.55, 11.11], [42.78, 10.93], [42.56, 10.57], [42.93, 10.02], [43.3, 9.54], [43.68, 9.18], [46.95, 8.0],
];
const ADDIS: [number, number] = [38.75, 9.02];
const CITIES: [number, number][] = [
  [37.47, 12.6], // Gondar
  [37.39, 11.59], // Bahir Dar
  [39.47, 13.5], // Mekelle
  [41.86, 9.6], // Dire Dawa
  [39.27, 8.54], // Adama
  [38.48, 7.06], // Hawassa
  [36.83, 7.67], // Jimma
];
const DEG = 0.165; // metres on the wall per degree
const at = ([lon, lat]: [number, number], z = 0) => new THREE.Vector3((lon - 40.4) * DEG, (lat - 9.2) * DEG, z);

function inside(x: number, y: number) {
  let hit = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function EthiopiaMap() {
  const reduced = useRoom((s) => s.reduced);
  const pulse = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.SpriteMaterial>(null);
  const dot = useMemo(() => makeSoftDot(), []);
  const pins = useMemo(() => {
    const out: THREE.Vector3[] = [];
    const step = 0.42;
    for (let r = 0, lat = 3.5; lat < 15; lat += step * 0.866, r++)
      for (let lon = 32.8 + (r % 2) * (step / 2); lon < 48; lon += step) if (inside(lon, lat)) out.push(at([lon, lat], 0.012));
    return out;
  }, []);
  const { border, threads } = useMemo(() => {
    const pts = OUTLINE.map((p) => at(p, 0.012));
    const path = new THREE.CurvePath<THREE.Vector3>();
    pts.forEach((p, i) => path.add(new THREE.LineCurve3(p, pts[(i + 1) % pts.length])));
    // brass wire round the border, red thread from Addis to the other cities
    const a = at(ADDIS, 0.03), seg: THREE.Vector3[] = [];
    CITIES.forEach((c) => seg.push(a, at(c, 0.03)));
    return { border: new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 240, 0.008, 6, false), threads: new THREE.BufferGeometry().setFromPoints(seg) };
  }, []);
  const label = useMemo(
    () =>
      canvas(1024, 200, (ctx) => {
        ctx.fillStyle = '#E8CF9A';
        ctx.textAlign = 'center';
        ctx.font = `700 104px ${fontFamily('--font-ethiopic', 'serif')}`;
        ctx.fillText('አዲስ አበባ', 512, 104);
        ctx.font = `500 46px ${fontFamily('--font-archivo', 'sans-serif')}`;
        ctx.fillText('Where I build from', 512, 176);
      }),
    [],
  );
  useFrame(({ clock }) => {
    if (reduced) return;
    const p = (clock.elapsedTime * 0.45) % 1;
    if (pulse.current) {
      pulse.current.scale.setScalar(0.05 + p * 0.24);
      (pulse.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.8;
    }
    if (glow.current) glow.current.opacity = 0.65 + Math.sin(clock.elapsedTime * 2) * 0.15;
  });
  const addis = at(ADDIS, 0.035);
  return (
    <group position={[0, 1.88, 0]}>
      <instancedMesh
        args={[undefined, undefined, pins.length]}
        material={brass}
        ref={(m) => {
          if (!m) return;
          const o = new THREE.Object3D();
          pins.forEach((p, i) => {
            o.position.copy(p);
            o.updateMatrix();
            m.setMatrixAt(i, o.matrix);
          });
          m.instanceMatrix.needsUpdate = true;
          m.computeBoundingSphere();
        }}
      >
        <sphereGeometry args={[0.0165, 10, 8]} />
      </instancedMesh>
      <mesh geometry={border} material={brass} />
      <lineSegments geometry={threads}>
        <lineBasicMaterial color="#E4573D" />
      </lineSegments>
      {CITIES.map((c) => (
        <mesh key={c[0]} position={at(c, 0.03)}>
          <sphereGeometry args={[0.028, 14, 10]} />
          <meshStandardMaterial color="#C8452F" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={addis}>
        <sphereGeometry args={[0.042, 18, 12]} />
        <meshBasicMaterial color="#FFD66B" toneMapped={false} />
      </mesh>
      <mesh ref={pulse} position={addis} scale={0.05}>
        <ringGeometry args={[0.9, 1, 40]} />
        <meshBasicMaterial color="#FFD66B" transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <sprite position={[addis.x, addis.y, 0.06]} scale={0.42}>
        <spriteMaterial ref={glow} map={dot} color="#FFC857" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh position={[0.92, -0.86, 0.006]}>
        <planeGeometry args={[1.5, 0.293]} />
        <meshBasicMaterial map={label} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ---------- Woven sefed baskets, hung the way they are at home ---------- */
const BASKETS: { at: [number, number]; r: number; dyes: string[]; petals: number }[] = [
  { at: [1.95, 2.12], r: 0.36, dyes: ['#C8452F', '#2B3A67', '#2E7D5B'], petals: 12 },
  { at: [2.6, 1.72], r: 0.27, dyes: ['#2E7D5B', '#D98A2B'], petals: 8 },
  { at: [1.95, 1.4], r: 0.23, dyes: ['#8E2F4F', '#2B3A67'], petals: 10 },
  { at: [2.62, 2.36], r: 0.2, dyes: ['#D98A2B', '#C8452F'], petals: 8 },
];
function Baskets() {
  const tex = useMemo(() => BASKETS.map((b) => canvas(512, 512, (ctx) => weave(ctx, 512, b.dyes, b.petals))), []);
  // a shallow bowl: UVs taken from the front so the pattern lies flat on it
  const bowl = useMemo(() => {
    const g = new THREE.CircleGeometry(1, 48);
    const ring = new THREE.RingGeometry(0.0001, 1, 48, 6);
    const p = ring.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.16 * (p.getX(i) ** 2 + p.getY(i) ** 2));
    ring.computeVertexNormals();
    g.dispose();
    return ring;
  }, []);
  return (
    <>
      {BASKETS.map((b, i) => (
        <group key={i} position={[b.at[0], b.at[1], 0.012]} scale={b.r}>
          <mesh geometry={bowl} castShadow receiveShadow>
            <meshStandardMaterial map={tex[i]} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, 0.16]}>
            <torusGeometry args={[1, 0.035, 8, 48]} />
            <meshStandardMaterial color={b.dyes[0]} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- A low bench with cushions under the baskets ---------- */
function Bench() {
  const cushions = [
    { x: 1.72, c: '#C8452F', r: 0.12 },
    { x: 2.2, c: '#D9B26F', r: -0.08 },
    { x: 2.74, c: '#2B3A67', r: 0.1 },
  ];
  return (
    <group>
      <RoundedBox args={[1.75, 0.07, 0.46]} radius={0.02} position={[2.2, 0.4, 0.27]} material={oak} castShadow receiveShadow />
      {[1.45, 2.95].map((x) => (
        <mesh key={x} position={[x, 0.185, 0.27]} material={oak} castShadow>
          <boxGeometry args={[0.07, 0.37, 0.4]} />
        </mesh>
      ))}
      <RoundedBox args={[1.68, 0.09, 0.42]} radius={0.04} position={[2.2, 0.475, 0.27]} castShadow receiveShadow>
        <meshStandardMaterial color="#EDE6D6" roughness={0.95} />
      </RoundedBox>
      {cushions.map((q) => (
        <RoundedBox key={q.x} args={[0.38, 0.36, 0.12]} radius={0.055} position={[q.x, 0.69, 0.13]} rotation={[-0.24, 0, q.r]} castShadow>
          <meshStandardMaterial color={q.c} roughness={0.95} />
        </RoundedBox>
      ))}
    </group>
  );
}

export function Enclosure({ stripe }: { stripe: THREE.Texture }) {
  return (
    <group>
      <Ceiling />
      <Pendant />
      {/* right wall: local x runs along the room's depth */}
      <group position={[x1, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[CZ, H / 2, 0]} material={mats.side} receiveShadow>
          <planeGeometry args={[D, H]} />
        </mesh>
        <Indoors behind="right">
          <mesh position={[CZ, 0.06, 0.012]} material={mats.trim}>
            <boxGeometry args={[D, 0.12, 0.025]} />
          </mesh>
          <mesh position={[CZ, 2.95, 0.002]}>
            <planeGeometry args={[D, 0.09]} />
            <meshStandardMaterial map={stripe} roughness={0.8} />
          </mesh>
          <group position={[-0.75, 0, 0]}>
            <EthiopiaMap />
          </group>
          <Baskets />
          <Bench />
        </Indoors>
        {/* washes the map and the baskets */}
        <pointLight position={[0.5, 2.35, 1.5]} color="#FFDDAE" intensity={3.2} distance={4.6} decay={1.4} />
      </group>
      {/* front wall, behind the visitor */}
      <group position={[CX, 0, z1]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, H / 2, 0]} material={mats.wall} receiveShadow>
          <planeGeometry args={[W, H]} />
        </mesh>
        <mesh position={[0, 0.06, 0.012]} material={mats.trim}>
          <boxGeometry args={[W, 0.12, 0.025]} />
        </mesh>
        <mesh position={[0, 2.95, 0.002]}>
          <planeGeometry args={[W, 0.09]} />
          <meshStandardMaterial map={stripe} roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}
