'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { L } from '../positions';
import { sky, useRoom } from '../store';

const MODEL = '/models/bed.glb';
useGLTF.preload(MODEL);

/** His bed, modelled in Blender. The blanket lies folded in the day and covers him while he sleeps. */
export function Bed() {
  const { nodes, materials } = useGLTF(MODEL);
  const asleep = useRoom((s) => s.asleep);
  const light = useRef<THREE.PointLight>(null);
  const parts = useMemo(() => {
    const n = nodes as Record<string, THREE.Object3D>;
    Object.values(n).forEach((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return { root: n.Bed, folded: n.BlanketFolded, over: n.BlanketOver };
  }, [nodes]);
  const shade = (materials as Record<string, THREE.MeshStandardMaterial>).NightShade;

  useEffect(() => {
    parts.folded.visible = !asleep;
    parts.over.visible = asleep;
  }, [asleep, parts]);

  useFrame(() => {
    // the bedside lamp comes on as the room gets dark
    const night = 1 - THREE.MathUtils.smoothstep(sky.t, 0.15, 0.6);
    if (light.current) light.current.intensity = night * 1.6;
    if (shade) shade.emissiveIntensity = 0.3 + night * 2.2;
  });

  return (
    <group position={L.bed} rotation={[0, Math.PI / 2, 0]}>
      <primitive object={parts.root} />
      <pointLight ref={light} position={[-0.84, 0.8, -0.85]} color="#D9B26F" distance={2.6} decay={1.6} intensity={0} />
    </group>
  );
}
