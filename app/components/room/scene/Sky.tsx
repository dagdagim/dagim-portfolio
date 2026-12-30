'use client';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { room, sky, useRoom } from '../store';
import { makeBeam, makeDayView, makeNightView } from '../textures';

/* Shared materials whose colour follows the time of day. */
export const mats = {
  wall: new THREE.MeshStandardMaterial({ color: '#2F4A3F', roughness: 0.92 }),
  side: new THREE.MeshStandardMaterial({ color: '#283F36', roughness: 0.92 }),
  trim: new THREE.MeshStandardMaterial({ color: '#24224F', roughness: 0.8 }),
  floor: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0.02 }),
};

const C = (h: string) => new THREE.Color(h);
const NIGHT = {
  bg: C('#0F1A16'), wall: C('#28433F'), side: C('#213733'), trim: C('#16241E'), floor: C('#8A7660'),
  hemiSky: C('#A9BCC8'), hemiGround: C('#3A2A1C'), sun: C('#AFC2E8'), amb: C('#9AAAB2'),
};
// the wall paints are a little lighter than Dagim's picks (#2F4A3F, side #283F36), so that lit and
// tone-mapped they come out as those colours on screen
const DAY = {
  bg: C('#CFE2F6'), wall: C('#355A57'), side: C('#2D4C48'), trim: C('#2C4A3E'), floor: C('#FFFFFF'),
  hemiSky: C('#FFFFFF'), hemiGround: C('#B48A64'), sun: C('#FFE3B5'), amb: C('#FFF4E6'),
};
// golden hour, blended in around dawn and dusk
const GOLD = C('#D9B26F');

/** A day lasts 104 seconds in auto mode: about 35 s of day, a slightly longer night (about 42 s,
 *  time for him to go to bed and sleep), short dawns and dusks. */
const CYCLE = 104;
function autoDaylight(t: number) {
  const p = (t / CYCLE + 0.18) % 1; // start in the late morning
  const s = Math.sin(p * Math.PI * 2);
  return THREE.MathUtils.clamp(0.38 + s * 1.25, 0, 1);
}

export function DayNight() {
  const scene = useThree((s) => s.scene);
  const amb = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const sunTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.6, 0, -1.2);
    return o;
  }, []);
  const bg = useMemo(() => new THREE.Color(), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const clockStart = useRef<number | null>(null);

  useFrame(({ clock }, dt) => {
    const s = room.get();
    if (clockStart.current === null) clockStart.current = clock.elapsedTime;
    const wanted = s.dayMode === 'auto' ? (s.reduced ? 1 : autoDaylight(clock.elapsedTime - clockStart.current)) : s.dayMode === 'day' ? 1 : 0;
    sky.target = wanted;
    sky.t = s.reduced ? wanted : THREE.MathUtils.damp(sky.t, wanted, s.dayMode === 'auto' ? 3 : 1.6, dt);
    const d = sky.t;
    const gold = Math.max(0, 1 - Math.abs(d - 0.5) * 2.6); // strongest half-way

    bg.lerpColors(NIGHT.bg, DAY.bg, d);
    if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color();
    (scene.background as THREE.Color).copy(bg);
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(bg);

    mats.wall.color.lerpColors(NIGHT.wall, DAY.wall, d).lerp(GOLD, gold * 0.12);
    mats.side.color.lerpColors(NIGHT.side, DAY.side, d).lerp(GOLD, gold * 0.1);
    mats.trim.color.lerpColors(NIGHT.trim, DAY.trim, d);
    mats.floor.color.lerpColors(NIGHT.floor, DAY.floor, d);

    const lamp = s.lampOn ? 1 : 0.6;
    if (amb.current) {
      amb.current.intensity = THREE.MathUtils.lerp(0.5 * lamp, 0.55, d);
      amb.current.color.lerpColors(NIGHT.amb, DAY.amb, d);
    }
    if (hemi.current) {
      hemi.current.intensity = THREE.MathUtils.lerp(0.85 * lamp, 1.05, d);
      hemi.current.color.lerpColors(NIGHT.hemiSky, DAY.hemiSky, d);
      hemi.current.groundColor.lerpColors(NIGHT.hemiGround, DAY.hemiGround, d);
    }
    if (sun.current) {
      // the sun climbs over the window; the moon sits lower and bluer
      sun.current.intensity = THREE.MathUtils.lerp(0.55, 3.1, d);
      tmp.lerpColors(NIGHT.sun, DAY.sun, d).lerp(GOLD, gold * 0.7);
      sun.current.color.copy(tmp);
      sun.current.position.set(-9.5, THREE.MathUtils.lerp(3.2, 6.2, d), -0.9 + (1 - d) * 1.2);
    }
    if (fill.current) fill.current.intensity = THREE.MathUtils.lerp(0.3, 0.55, d);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.18, 0.75, d);
  });

  return (
    <>
      <ambientLight ref={amb} />
      <hemisphereLight ref={hemi} />
      <primitive object={sunTarget} />
      <directionalLight
        ref={sun}
        target={sunTarget}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={7}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={22}
      />
      <directionalLight ref={fill} position={[6, 6, 6]} color="#FFE6CC" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} color="#FFF1DC" position={[-6, 3, -1]} rotation={[0, Math.PI / 2, 0]} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#CFE2FF" position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} />
        <Lightformer form="ring" intensity={0.8} color="#FFB03B" position={[4, 2, 4]} scale={2} />
      </Environment>
    </>
  );
}

/* ---------- Window over Addis: day and night cross-fade, curtains sway ---------- */
export function Window() {
  const night = useMemo(() => makeNightView(), []);
  const day = useMemo(() => makeDayView(), []);
  const beam = useMemo(() => makeBeam(), []);
  const dayMat = useRef<THREE.MeshBasicMaterial>(null);
  const shafts = useRef<THREE.MeshBasicMaterial[]>([]);
  const curtains = useRef<THREE.Mesh[]>([]);
  const base = useRef<Float32Array[]>([]);
  const reduced = useRoom((s) => s.reduced);
  const [x, y, z] = L.window;

  const curtainGeos = useMemo(() => [0, 1].map(() => new THREE.PlaneGeometry(0.42, 1.75, 12, 1)), []);

  useFrame(({ clock }) => {
    const d = sky.t;
    if (dayMat.current) dayMat.current.opacity = d;
    shafts.current.forEach((m, i) => m && (m.opacity = d * (i === 0 ? 0.16 : 0.1)));
    if (reduced) return;
    const t = clock.elapsedTime;
    curtains.current.forEach((mesh, k) => {
      if (!mesh) return;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      if (!base.current[k]) base.current[k] = Float32Array.from(pos.array as Float32Array);
      const b = base.current[k];
      for (let i = 0; i < pos.count; i++) {
        const px = b[i * 3], py = b[i * 3 + 1];
        const fold = Math.sin(px * 38 + k) * 0.025;
        const sway = Math.sin(t * 1.1 + px * 6 + k) * 0.018 * (0.9 - py / 1.75);
        pos.setZ(i, fold + sway);
      }
      pos.needsUpdate = true;
    });
  });

  return (
    <group>
      <group position={[x - 0.2, y, z]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.25]}>
          <planeGeometry args={[2.6, 2]} />
          <meshBasicMaterial map={night} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.249]}>
          <planeGeometry args={[2.6, 2]} />
          <meshBasicMaterial ref={dayMat} map={day} transparent toneMapped={false} />
        </mesh>
        {/* frame and mullions */}
        {[
          [0, 0.67, 1.78, 0.05], [0, -0.67, 1.78, 0.07], [0.87, 0, 0.05, 1.38], [-0.87, 0, 0.05, 1.38], [0, 0, 0.035, 1.3], [0, 0.1, 1.7, 0.03],
        ].map(([px, py, w, h], i) => (
          <mesh key={i} position={[px, py, 0.12]} castShadow>
            <boxGeometry args={[w, h, 0.06]} />
            <meshStandardMaterial color="#F7F2E8" roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, -0.7, 0.24]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.04, 0.22]} />
          <meshStandardMaterial color="#F7F2E8" roughness={0.5} />
        </mesh>
        {/* a little cactus and a jar of pens on the sill */}
        <mesh position={[0.55, -0.62, 0.24]} castShadow>
          <cylinderGeometry args={[0.05, 0.04, 0.1, 16]} />
          <meshStandardMaterial color="#C8452F" />
        </mesh>
        <mesh position={[0.55, -0.51, 0.24]} castShadow>
          <capsuleGeometry args={[0.03, 0.1, 6, 12]} />
          <meshStandardMaterial color="#3E9C5E" roughness={0.7} />
        </mesh>
        <mesh position={[-0.5, -0.63, 0.24]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.09, 16]} />
          {/* plain see-through glass: a transmission material here makes three.js draw the whole room twice */}
          <meshStandardMaterial color="#BFE3FF" transparent opacity={0.45} roughness={0.1} />
        </mesh>
        {[-0.012, 0.004, 0.018].map((o, i) => (
          <mesh key={o} position={[-0.5 + o, -0.56, 0.24 + o * 0.5]} rotation={[0, 0, o * 6]}>
            <cylinderGeometry args={[0.004, 0.004, 0.13, 6]} />
            <meshStandardMaterial color={['#2346E0', '#D9412E', '#FFCD1F'][i]} />
          </mesh>
        ))}
        {/* curtain rod and curtains */}
        <mesh position={[0, 0.86, 0.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 2.5, 10]} />
          <meshStandardMaterial color="#B08850" metalness={0.7} roughness={0.3} />
        </mesh>
        {[-1, 1].map((sd, k) => (
          <mesh
            key={sd}
            ref={(m) => {
              if (m) curtains.current[k] = m;
            }}
            geometry={curtainGeos[k]}
            position={[sd * 1.08, -0.02, 0.22]}
            castShadow
          >
            <meshStandardMaterial color="#F2E3C6" roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      {/* sun shafts falling through the window onto the floor */}
      {[0, 1].map((i) => (
        <mesh key={i} position={[x + 1.25 + i * 0.25, 1.05, z + (i ? 0.25 : -0.15)]} rotation={[0, Math.PI / 2, -0.62 - i * 0.06]} raycast={() => null}>
          <planeGeometry args={[1.4 - i * 0.4, 3.2]} />
          <meshBasicMaterial
            ref={(m) => {
              if (m) shafts.current[i] = m;
            }}
            map={beam}
            color="#FFE8B8"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
