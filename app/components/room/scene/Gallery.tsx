'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { Hot, damp } from '../interact';
import { room, useRoom } from '../store';
import { projects } from '../../../data/content';

/* ---------- Framed screenshots of shipped work, on the wall by the printer ---------- */
const PICKS = ['geezbid', 'grandview', 'player', 'medicare', 'pharmacy', 'mekdi'];
const IW = 0.44, IH = 0.214; // the covers are about 2.05 : 1
const COLS = [-0.53, 0, 0.53];
const ROWS = [0.22, -0.22];

const frameMat = new THREE.MeshStandardMaterial({ color: '#1B1A22', roughness: 0.55 });
const mat = new THREE.MeshStandardMaterial({ color: '#F7F3EA', roughness: 0.9 });
const brass = new THREE.MeshStandardMaterial({ color: '#C9A15A', metalness: 0.85, roughness: 0.3 });

function Frame({ id, src, at, tilt }: { id: string; src: string; at: [number, number]; tilt: number }) {
  const tex = useTexture(src);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const g = useRef<THREE.Group>(null);
  const hovered = useRoom((s) => s.hovered === `art-${id}`);
  const p = projects.find((x) => x.id === id);
  useFrame((_, dt) => {
    if (!g.current) return;
    g.current.rotation.z = damp(g.current.rotation.z, hovered ? 0 : tilt, 8, dt);
    g.current.position.z = damp(g.current.position.z, hovered ? 0.05 : 0, 10, dt);
  });
  return (
    <Hot
      id={`art-${id}`}
      label={`Open ${p?.name ?? id}`}
      onSelect={() => room.open(id)}
      grow={1.06}
      position={[at[0], at[1], 0]}
      labelAt={[0, IH / 2 + 0.12, 0.1]}
    >
      <group ref={g} rotation={[0, 0, tilt]}>
        <mesh position={[0, 0, 0.012]} material={frameMat} castShadow>
          <boxGeometry args={[IW + 0.09, IH + 0.09, 0.024]} />
        </mesh>
        <mesh position={[0, 0, 0.0245]} material={mat}>
          <planeGeometry args={[IW + 0.05, IH + 0.05]} />
        </mesh>
        <mesh position={[0, 0, 0.026]}>
          <planeGeometry args={[IW, IH]} />
          <meshStandardMaterial map={tex} roughness={0.5} />
        </mesh>
      </group>
    </Hot>
  );
}

export function Gallery() {
  const items = useMemo(
    () =>
      PICKS.map((id) => projects.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => !!p && !!(p.cover ?? p.shot))
        .slice(0, 6),
    [],
  );
  const [x, y, z] = L.gallery;
  return (
    <group position={[x, y, z]}>
      {items.map((p, i) => (
        <Frame
          key={p.id}
          id={p.id}
          src={(p.cover ?? p.shot)!}
          at={[COLS[i % 3], ROWS[Math.floor(i / 3)]]}
          tilt={[0.012, -0.008, 0.006, -0.01, 0.009, -0.006][i]}
        />
      ))}
      {/* a brass picture light over each column */}
      {COLS.map((cx) => (
        <group key={cx} position={[cx, ROWS[0] + IH / 2 + 0.11, 0]}>
          <mesh position={[0, 0, 0.03]} material={brass}><boxGeometry args={[0.03, 0.03, 0.06]} /></mesh>
          <mesh position={[0, 0.0, 0.09]} rotation={[0, 0, Math.PI / 2]} material={brass} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.26, 14]} />
          </mesh>
          <mesh position={[0, -0.012, 0.09]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 8]} />
            <meshBasicMaterial color="#FFE8B8" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, ROWS[0] + 0.05, 0.4]} intensity={0.9} distance={1.6} decay={1.8} color="#FFD9A0" />
    </group>
  );
}

/* ---------- A big monstera in a terracotta pot, in the corner ---------- */
const leafShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.16, 0.04, 0.2, 0.26, 0, 0.36);
  s.bezierCurveTo(-0.2, 0.26, -0.16, 0.04, 0, 0);
  // the splits a monstera leaf is known for
  for (let i = 0; i < 3; i++) {
    const hole = new THREE.Path();
    const yy = 0.1 + i * 0.08;
    hole.absellipse(0.08, yy, 0.022, 0.012, 0, Math.PI * 2, false, 0.4);
    s.holes.push(hole);
    const hole2 = new THREE.Path();
    hole2.absellipse(-0.08, yy, 0.022, 0.012, 0, Math.PI * 2, false, -0.4);
    s.holes.push(hole2);
  }
  return new THREE.ShapeGeometry(s, 10);
})();

export function FloorPlant() {
  const g = useRef<THREE.Group>(null);
  const reduced = useRoom((s) => s.reduced);
  const leaves = useMemo(() => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2 + rnd() * 0.4;
      const h = 0.45 + rnd() * 0.55;
      return { a, h, tilt: 0.5 + rnd() * 0.5, len: h + 0.1, s: 0.9 + rnd() * 0.5 };
    });
  }, []);
  useFrame(({ clock }) => {
    if (g.current && !reduced) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.015;
  });
  return (
    <group position={L.floorPlant}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.15, 0.4, 28]} />
        <meshStandardMaterial color="#C0623A" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.39, 0]} castShadow>
        <torusGeometry args={[0.2, 0.02, 8, 28]} />
        <meshStandardMaterial color="#B25632" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.385, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.19, 24]} />
        <meshStandardMaterial color="#3B2A1E" roughness={1} />
      </mesh>
      <group ref={g} position={[0, 0.38, 0]}>
        {leaves.map((l, i) => (
          <group key={i} rotation={[0, l.a, 0]}>
            {/* stem */}
            <mesh position={[0, l.h / 2, l.h * 0.18]} rotation={[0.35, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.008, l.len, 6]} />
              <meshStandardMaterial color="#3F7D3A" roughness={0.8} />
            </mesh>
            <mesh geometry={leafShape} position={[0, l.h, l.h * 0.36]} rotation={[l.tilt, 0, 0]} scale={l.s} castShadow>
              <meshStandardMaterial color={i % 3 ? '#2F7D3B' : '#3B9147'} roughness={0.55} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
