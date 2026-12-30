'use client';
import { useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, useCursor } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import * as THREE from 'three';
import { room, useRoom } from './store';
import type { V3 } from './positions';

export const damp = (a: number, b: number, lambda: number, dt: number) => THREE.MathUtils.damp(a, b, lambda, dt);

type HotProps = {
  id: string;
  label: string;
  onSelect: () => void;
  children: ReactNode;
  position?: V3;
  rotation?: V3;
  labelAt?: V3;
  grow?: number;
  marker?: V3; // where the "click me" marker floats, relative to the group
  pivot?: V3; // the point it grows around, in the same space as its children
};

// A clickable thing: grows a little on hover, shows its name, and points the cursor.
export function Hot({ id, label, onSelect, children, position, rotation, labelAt = [0, 0.35, 0], grow = 1.05, marker, pivot = [0, 0, 0] }: HotProps) {
  const ref = useRef<Group>(null);
  const hovered = useRoom((s) => s.hovered === id);
  const overview = useRoom((s) => s.view === 'overview');
  useCursor(hovered);

  useFrame((_, dt) => {
    if (!ref.current) return;
    const k = damp(ref.current.scale.x, hovered && overview ? grow : 1, 12, dt);
    ref.current.scale.setScalar(k);
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    room.set({ hovered: id });
  };
  const out = () => room.set((s) => (s.hovered === id ? { hovered: null } : {}));
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8) return; // that was a drag to look around, not a click
    room.set({ hovered: null });
    onSelect();
  };

  return (
    <group position={position} rotation={rotation}>
      <group position={pivot}>
        <group ref={ref} onPointerOver={over} onPointerOut={out} onClick={click}>
          <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{children}</group>
        </group>
      </group>
      {marker && overview && <Marker at={marker} hidden={hovered} />}
      {hovered && overview && (
        <Html position={labelAt} center zIndexRange={[20, 10]} className="hot-label-wrap" pointerEvents="none">
          <span className="hot-label">{label}</span>
        </Html>
      )}
    </group>
  );
}

// A small amber diamond that bobs over the things you can open.
export function Marker({ at, hidden }: { at: V3; hidden?: boolean }) {
  const ref = useRef<Mesh>(null);
  const seed = useRef(Math.random() * 10);
  const reduced = useRoom((s) => s.reduced);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime + seed.current;
    ref.current.position.y = at[1] + (reduced ? 0 : Math.sin(t * 2.2) * 0.025);
    ref.current.rotation.y = reduced ? 0.8 : t * 1.5;
    const s = hidden ? 0.001 : 1;
    ref.current.scale.setScalar(THREE.MathUtils.damp(ref.current.scale.x, s, 10, 0.016));
  });
  return (
    <mesh ref={ref} position={at} raycast={() => null}>
      <octahedronGeometry args={[0.035, 0]} />
      <meshBasicMaterial color="#FFB03B" toneMapped={false} />
    </mesh>
  );
}
