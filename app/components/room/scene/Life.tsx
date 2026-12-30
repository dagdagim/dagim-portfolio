'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { Hot } from '../interact';
import { room, useRoom } from '../store';
import { makeLetter } from '../textures';

/* ---------- A cat asleep on the rug ---------- */
export function Cat() {
  const awake = useRoom((s) => s.catAwake);
  const reduced = useRoom((s) => s.reduced);
  const body = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const zs = useRef<(THREE.Sprite | null)[]>([]);
  const z = useMemo(() => makeLetter('z', '#C9C2E8'), []);
  const tailGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, 0.01, 0.06), new THREE.Vector3(0.2, 0.01, 0.16), new THREE.Vector3(0.14, 0.01, 0.26),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.022, 8, false);
  }, []);

  useEffect(() => {
    if (!awake) return;
    const id = setTimeout(() => room.set({ catAwake: false }), 4500);
    return () => clearTimeout(id);
  }, [awake]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (body.current) body.current.scale.y = 1 + (reduced ? 0 : Math.sin(t * 1.6) * 0.05);
    if (head.current) {
      head.current.rotation.x = THREE.MathUtils.damp(head.current.rotation.x, awake ? -0.5 : 0.25, 6, dt);
      head.current.position.y = THREE.MathUtils.damp(head.current.position.y, awake ? 0.16 : 0.09, 6, dt);
    }
    if (tail.current && !reduced) tail.current.rotation.y = Math.sin(t * (awake ? 4 : 0.8)) * (awake ? 0.5 : 0.15);
    zs.current.forEach((sp, i) => {
      if (!sp) return;
      const p = (t * 0.25 + i / 3) % 1;
      sp.position.set(0.12 + p * 0.1, 0.22 + p * 0.3, -0.05);
      sp.scale.setScalar(0.05 + p * 0.05);
      (sp.material as THREE.SpriteMaterial).opacity = awake || reduced ? 0 : Math.sin(p * Math.PI) * 0.9;
    });
  });

  const fur = '#8B8FA8';
  return (
    <Hot id="cat" label={awake ? 'Mew' : 'Shh, she is asleep'} onSelect={() => room.set({ catAwake: true })} grow={1.06} position={L.cat} rotation={[0, 0.9, 0]} labelAt={[0, 0.5, 0]}>
      <mesh ref={body} position={[0, 0.09, 0]} scale={[1, 1, 1]} castShadow>
        <sphereGeometry args={[0.15, 24, 16]} />
        <meshStandardMaterial color={fur} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.06, 0]} scale={[1.45, 0.62, 1]} castShadow>
        <sphereGeometry args={[0.15, 24, 16]} />
        <meshStandardMaterial color={fur} roughness={0.9} />
      </mesh>
      <group ref={head} position={[-0.2, 0.09, 0.02]}>
        <mesh castShadow>
          <sphereGeometry args={[0.085, 20, 14]} />
          <meshStandardMaterial color={fur} roughness={0.9} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.01, 0.075, s * 0.045]} rotation={[s * 0.3, 0, 0]} castShadow>
            <coneGeometry args={[0.028, 0.06, 4]} />
            <meshStandardMaterial color="#6E7290" roughness={0.9} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[-0.075, 0.015, s * 0.032]} scale={[1, awake ? 1 : 0.15, 1]}>
            <sphereGeometry args={[0.014, 10, 8]} />
            <meshBasicMaterial color={awake ? '#B5F03A' : '#2A2A3A'} />
          </mesh>
        ))}
        <mesh position={[-0.083, -0.012, 0]}>
          <sphereGeometry args={[0.009, 8, 6]} />
          <meshBasicMaterial color="#E28A9B" />
        </mesh>
      </group>
      <group ref={tail} position={[0.18, 0.03, 0]}>
        <mesh geometry={tailGeo} castShadow>
          <meshStandardMaterial color="#6E7290" roughness={0.9} />
        </mesh>
      </group>
      {[0, 1, 2].map((i) => (
        <sprite key={i} ref={(el) => { zs.current[i] = el; }} raycast={() => null}>
          <spriteMaterial map={z} transparent depthWrite={false} />
        </sprite>
      ))}
      {awake && (
        <Html position={[-0.2, 0.42, 0]} center pointerEvents="none" zIndexRange={[25, 15]}>
          <div className="bubble bubble-small">Mew.</div>
        </Html>
      )}
    </Hot>
  );
}

/* ---------- Paper plane circling the room: catch it to write to me ---------- */
export function PaperPlane() {
  const g = useRef<THREE.Group>(null);
  const reduced = useRoom((s) => s.reduced);
  const geo = useMemo(() => {
    const v = new Float32Array([
      0, 0, 0.16, -0.09, 0, -0.08, 0, 0.0, -0.06,
      0, 0, 0.16, 0, 0.0, -0.06, 0.09, 0, -0.08,
      0, 0, 0.16, 0, 0.0, -0.06, 0, -0.035, -0.07,
    ]);
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.BufferAttribute(v, 3));
    b.computeVertexNormals();
    return b;
  }, []);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = reduced ? 1 : clock.elapsedTime * 0.25;
    const cx = 0.3, cz = -0.9, rx = 2.2, rz = 1.3;
    const x = cx + Math.cos(t) * rx, z = cz + Math.sin(t) * rz, y = 2.35 + Math.sin(t * 3) * 0.12;
    g.current.position.set(x, y, z);
    const dx = -Math.sin(t) * rx, dz = Math.cos(t) * rz;
    g.current.rotation.set(0, Math.atan2(dx, dz), -0.35 + Math.cos(t * 3) * 0.1);
  });
  return (
    <group ref={g}>
      <Hot id="plane" label="Catch it to write to me" onSelect={() => room.go('mail')} grow={1.3} labelAt={[0, 0.22, 0]}>
        <mesh geometry={geo} castShadow>
          <meshStandardMaterial color="#FBF5E8" side={THREE.DoubleSide} roughness={0.8} />
        </mesh>
        {/* a bigger invisible target so it is easy to catch */}
        <mesh visible={false}>
          <sphereGeometry args={[0.2, 8, 6]} />
        </mesh>
      </Hot>
    </group>
  );
}

export function Dust() {
  const reduced = useRoom((s) => s.reduced);
  const lampOn = useRoom((s) => s.lampOn);
  if (reduced) return null;
  return (
    <>
      <Sparkles count={45} scale={[2.6, 1.6, 1.4]} position={[0, 1.35, -2.2]} size={2.2} speed={0.25} opacity={lampOn ? 0.6 : 0.15} color="#FFD9A0" noise={0.6} />
      <Sparkles count={25} scale={[1.6, 1.4, 2]} position={[-3.9, 1.7, -0.9]} size={1.6} speed={0.15} opacity={0.35} color="#B8C4FF" />
    </>
  );
}
