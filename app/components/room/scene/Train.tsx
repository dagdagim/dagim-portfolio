'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { Hot } from '../interact';
import { room, useRoom } from '../store';
import { makeSoftDot } from '../textures';

/* ---------- A wooden toy train going round and round on the floor ---------- */
const LINES = [
  'Choo choo! Next stop: Djibouti.',
  'Toot toot! Carrying a fresh build.',
  'Choo choo! On time, unlike most APIs.',
  'All aboard! Seats in the yellow wagon.',
];
const R = L.trainR;
const SLEEPERS = 44;
const PUFFS = 7;
const CARS = [0, 0.25, 0.45]; // distance behind the engine, along the track

const MODEL = '/models/train.glb';
useGLTF.preload(MODEL);

/** Engine, wagons, track, hill and tunnel, modelled in Blender (blender/build_models.py). */
function useTrain() {
  const { nodes } = useGLTF(MODEL);
  return useMemo(() => {
    const n = nodes as Record<string, THREE.Object3D>;
    const wheels: THREE.Object3D[] = [];
    Object.values(n).forEach((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
      if (o.name.startsWith('Wheel')) wheels.push(o);
    });
    return { cars: [n.Engine, n.WagonBlocks, n.WagonTank], track: n.Track, hill: n.Hill, flag: n.Flag, tunnel: n.Tunnel, wheels };
  }, [nodes]);
}

export function Train() {
  const poked = useRoom((s) => s.train);
  const reduced = useRoom((s) => s.reduced);
  const view = useRoom((s) => s.view);
  const [line, setLine] = useState<string | null>(null);
  const model = useTrain();
  const light = useRef<THREE.Sprite>(null);
  const puffs = useRef<(THREE.Sprite | null)[]>([]);
  const born = useMemo(() => Array.from({ length: PUFFS }, (_, i) => ({ t: -i * 0.25, p: new THREE.Vector3() })), []);
  const dot = useMemo(() => makeSoftDot(), []);
  const angle = useRef(0.4);
  const boost = useRef(0);

  useEffect(() => {
    if (!poked) return;
    setLine(LINES[(poked - 1) % LINES.length]);
    boost.current = 2.4;
    const id = setTimeout(() => setLine(null), 3600);
    return () => clearTimeout(id);
  }, [poked]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    boost.current = Math.max(0, boost.current - dt * 0.9);
    const speed = (reduced ? 0 : 0.32) + boost.current * 0.55; // radians a second
    angle.current += speed * dt;
    CARS.forEach((back, i) => {
      const g = model.cars[i];
      if (!g) return;
      const a = angle.current - back / R;
      g.position.set(Math.cos(a) * R, 0.012, Math.sin(a) * R);
      g.rotation.y = -a - Math.PI / 2;
    });
    model.wheels.forEach((w) => (w.rotation.z -= (speed * R * dt) / 0.024));
    if (model.flag && !reduced) model.flag.rotation.y = Math.sin(t * 2.2) * 0.25;
    if (light.current) (light.current.material as THREE.SpriteMaterial).opacity = 0.55 + Math.sin(t * 9) * 0.08;

    // smoke from the chimney, left behind in the air as the train moves on
    const a = angle.current;
    const chimney = new THREE.Vector3(Math.cos(a) * R, 0.18, Math.sin(a) * R).add(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.08));
    const life = boost.current > 0.2 ? 1.0 : 1.6;
    born.forEach((b, i) => {
      const s = puffs.current[i];
      if (!s) return;
      let age = t - b.t;
      if (age > life || age < 0) {
        if (age > life) {
          b.t = t;
          b.p.copy(chimney);
        }
        age = Math.max(0, t - b.t);
      }
      const k = age / life;
      s.visible = speed > 0.01 && k > 0 && k < 1;
      s.position.set(b.p.x, b.p.y + k * 0.22, b.p.z);
      s.scale.setScalar(0.04 + k * 0.1);
      (s.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.55;
    });
  });

  return (
    <Hot
      id="train"
      label="Toot the train"
      onSelect={() => room.set((s) => ({ train: s.train + 1 }))}
      grow={1.03}
      position={L.train}
      labelAt={[0, 0.55, 0]}
      marker={[0, 0.48, 0]}
    >
      <primitive object={model.track} />
      <primitive object={model.hill} />
      <primitive object={model.flag} />
      <primitive object={model.tunnel} />
      <primitive object={model.cars[0]}>
        <sprite ref={light} position={[0.125, 0.1, 0]} scale={0.09} raycast={() => null}>
          <spriteMaterial map={dot} color="#FFE08A" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      </primitive>
      <primitive object={model.cars[1]} />
      <primitive object={model.cars[2]} />
      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite key={i} ref={(s) => { puffs.current[i] = s; }} visible={false} raycast={() => null}>
          <spriteMaterial map={dot} color="#F4F1EC" transparent depthWrite={false} />
        </sprite>
      ))}
      {line && view === 'overview' && (
        <Html position={[0, 0.6, 0]} center zIndexRange={[25, 15]} pointerEvents="none">
          <div className="bubble bubble-small bubble-train" role="status">
            {line}
          </div>
        </Html>
      )}
    </Hot>
  );
}
