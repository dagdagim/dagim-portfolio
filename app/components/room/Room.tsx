'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { BookOpen, Coffee as CoffeeIcon, Download, House, Mail, Monitor as MonitorIcon, Moon, Printer as PrinterIcon, Smartphone, Sun, SunMoon, type LucideIcon } from 'lucide-react';
import './room.css';
import { ROOM, VIEWS, type V3 } from './positions';
import { room, useRoom, VIEW_LABEL, type DayMode, type View } from './store';
import { Desk, Monitor, Keyboard, Phone, Coffee, Lamp, Mug, Plant, Letters, Setup } from './scene/Desk';
import { Shell, Rug, Shelf, Rack, Clock, Neon, Diploma, Printer, Tower, StringLights } from './scene/Space';
import { DayNight, Window } from './scene/Sky';
import { Dagim } from './scene/Dagim';
import { Train } from './scene/Train';
import { Gallery, FloorPlant } from './scene/Gallery';
import { Cat, PaperPlane, Dust } from './scene/Life';
import { Bed } from './scene/Bed';
import { profile } from '../../data/content';
import { MonitorOS, PhoneOS, SkillsBlock, CvBlock, AboutBlock, ContactBlock } from './Screens';

type Props = { entered: boolean; onProgress: (p: number) => void; onReady: () => void; onExit: () => void };

const v = (a: V3) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);
// how far a visitor can turn (radians): from the window wall round to the wall with the map
const YAW: [number, number] = [-2.9, 1.05];
const ORBIT = -1.8; // the camera itself stops here; turning on pans its look along the wall with the map
const MAP_WALL = new THREE.Vector3(ROOM.x1, 1.7, -0.7);
const TILT: [number, number] = [-0.2, 0.42]; // and tilt: a little down, or up to the ceiling lamp
const FOV = 40;
const WIDE = 62; // widest lens, used when the wall behind the camera keeps it close
// the camera never leaves this box, so the walls and the ceiling always close the picture
const BOX = { x0: -3.1, x1: ROOM.x1 - 0.35, z1: ROOM.z1 - 0.2, y1: ROOM.h - 0.3 };

/* ---------- Camera: glides between views, leans toward the pointer in the overview ---------- */
function CameraRig({ entered, compact }: { entered: boolean; compact: boolean }) {
  const { camera, pointer, gl } = useThree();
  const target = useRef(v(VIEWS.intro.target));
  // drag (mouse) or swipe (touch) turns the view around what it looks at, and tilts it
  const look = useRef({ yaw: 0, vel: 0, tilt: 0, down: false, x: 0, y: 0, id: -1 });
  const offset = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const el = gl.domElement;
    const L = look.current;
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      L.down = true;
      L.x = e.clientX;
      L.y = e.clientY;
      L.id = e.pointerId;
      L.vel = 0;
    };
    const move = (e: PointerEvent) => {
      if (!L.down || e.pointerId !== L.id) return;
      const s = room.get();
      if (s.view !== 'overview' || !s.arrived) return;
      const dx = e.clientX - L.x, dy = e.clientY - L.y;
      L.x = e.clientX;
      L.y = e.clientY;
      L.tilt = THREE.MathUtils.clamp(L.tilt + (dy / Math.max(320, el.clientHeight)) * 1.1, ...TILT);
      const turn = (-dx / Math.max(320, el.clientWidth)) * (el.clientWidth < 600 ? 3.4 : 2.4);
      L.yaw = THREE.MathUtils.clamp(L.yaw + turn, ...YAW);
      L.vel = turn;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === L.id) L.down = false;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [gl]);
  const goal = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);
  const started = useRef(false);

  useEffect(() => {
    camera.position.set(...VIEWS.intro.pos);
    camera.lookAt(target.current);
  }, [camera]);

  useFrame(({ clock }, dt) => {
    const s = room.get();
    const cam = camera as THREE.PerspectiveCamera;
    let fov = FOV;
    if (!entered) {
      // slow orbit behind the splash
      const t = clock.elapsedTime * 0.08;
      goal.set(Math.sin(t) * 3 + 6, 5.5, Math.cos(t) * 3 + 8);
      goalTarget.set(...VIEWS.intro.target);
    } else {
      const view = VIEWS[s.view] ?? VIEWS.overview;
      goalTarget.set(...view.target);
      if (view.fit && !compact) {
        const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        const H = Math.max(320, gl.domElement.clientHeight);
        const { top, bottom } = view.fit.clear ?? { top: 0, bottom: 0 };
        const dH = ((view.fit.h / view.fit.margin) * (H / (H - top - bottom))) / (2 * half);
        const dW = view.fit.w / view.fit.margin / (2 * half * cam.aspect);
        const d = Math.max(dH, dW);
        // look a little below it, so it sits higher on the screen
        goalTarget.y -= (((bottom - top) / 2 / H) * 2 * half) * d;
        goal.copy(goalTarget).add(new THREE.Vector3(0, 0, d));
      } else {
        goal.set(...view.pos);
      }
      const L = look.current;
      if (s.view === 'overview') {
        if (!L.down) {
          // a little glide after letting go
          L.yaw = THREE.MathUtils.clamp(L.yaw + L.vel, ...YAW);
          L.vel *= Math.exp(-6 * dt);
        }
        if (!L.down && Math.abs(L.vel) < 1e-4) {
          goal.x += pointer.x * 0.45;
          goal.y += pointer.y * 0.25;
        }
        if (compact) goal.add(new THREE.Vector3(2.2, 1.2, 2.6));
        offset.copy(goal).sub(goalTarget).applyAxisAngle(UP, Math.max(L.yaw, ORBIT));
        // come closer rather than go through a wall, and widen the lens so the framing stays the same
        let t = 1;
        if (offset.x > 0) t = Math.min(t, (BOX.x1 - goalTarget.x) / offset.x);
        if (offset.x < 0) t = Math.min(t, (BOX.x0 - goalTarget.x) / offset.x);
        if (offset.z > 0) t = Math.min(t, (BOX.z1 - goalTarget.z) / offset.z);
        if (offset.y > 0) t = Math.min(t, (BOX.y1 - goalTarget.y) / offset.y);
        goal.copy(goalTarget).addScaledVector(offset, t);
        fov = Math.min(WIDE, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / t)));
        goalTarget.lerp(MAP_WALL, THREE.MathUtils.smoothstep(-L.yaw, 0.9, 2.1));
        goalTarget.z += THREE.MathUtils.smoothstep(-L.yaw, 2.1, 2.9) * 2.4;
        goalTarget.y += Math.tan(L.tilt) * goal.distanceTo(goalTarget);
      } else {
        L.vel = 0;
        L.yaw = THREE.MathUtils.damp(L.yaw, 0, 4, dt);
        L.tilt = 0;
      }
    }
    const speed = s.reduced ? 40 : entered && !started.current ? 1.6 : 3.4;
    const k = 1 - Math.exp(-speed * dt);
    cam.position.lerp(goal, k);
    target.current.lerp(goalTarget, k);
    cam.lookAt(target.current);
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * k;
      cam.updateProjectionMatrix();
    }
    if (entered && cam.position.distanceTo(goal) < 0.25) started.current = true;
    if (entered && !s.arrived && cam.position.distanceTo(goal) < 0.03) room.set({ arrived: true });
  });
  return null;
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => onReady());
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

function Scene({ entered, compact, onReady }: { entered: boolean; compact: boolean; onReady: () => void }) {
  return (
    <>
      <fog attach="fog" args={['#0F1A16', 12, 24]} />
      <DayNight />
      <CameraRig entered={entered} compact={compact} />
      <Suspense fallback={null}>
        <Shell />
        <Window />
        <Rug />
        <Desk />
        <Monitor compact={compact} />
        <Keyboard />
        <Phone compact={compact} />
        <Coffee />
        <Lamp />
        <Mug />
        <Plant />
        <Letters />
        <Setup />
        <Bed />
        <Dagim entered={entered} />
        <Shelf />
        <Rack />
        <Clock />
        <Neon />
        <Diploma />
        <Printer />
        <Tower />
        <StringLights />
        <Gallery />
        <FloorPlant />
        <Train />
        <Cat />
        <PaperPlane />
        <Dust />
        <Ready onReady={onReady} />
      </Suspense>
    </>
  );
}

const NAV: { view: View; icon: LucideIcon }[] = [
  { view: 'overview', icon: House },
  { view: 'monitor', icon: MonitorIcon },
  { view: 'phone', icon: Smartphone },
  { view: 'shelf', icon: BookOpen },
  { view: 'printer', icon: PrinterIcon },
  { view: 'coffee', icon: CoffeeIcon },
  { view: 'mail', icon: Mail },
];
const DAY: { mode: DayMode; icon: LucideIcon; label: string }[] = [
  { mode: 'day', icon: Sun, label: 'Daylight' },
  { mode: 'auto', icon: SunMoon, label: 'Let the day pass' },
  { mode: 'night', icon: Moon, label: 'Night' },
];
const HINTS: Partial<Record<View, string>> = {
  overview: 'Drag or swipe to look around. Click anything with a yellow diamond: try the keyboard, the robot or the train.',
  desk: 'Watch the screen. When the results show, click it to open the top one.',
};

function Panel({ view, compact }: { view: View; compact: boolean }) {
  const arrived = useRoom((s) => s.arrived);
  const show = arrived && (!['monitor', 'phone'].includes(view) || compact) && view !== 'overview' && view !== 'desk';
  const titles: Partial<Record<View, string>> = {
    shelf: 'What I work with',
    printer: 'My CV',
    coffee: 'About me',
    mail: 'Write to me',
    monitor: 'Projects',
    phone: 'Flutter apps',
  };
  if (!show) return null;
  return (
    <aside className={`panel panel-${view}`} aria-label={titles[view]}>
      <div className="panel-head">
        <h2>{titles[view]}</h2>
        <button type="button" className="panel-close" onClick={() => room.go('overview')}>
          Back to the room
        </button>
      </div>
      <div className="panel-body">
        {view === 'shelf' && (
          <>
            <p className="panel-lead">Each book on the shelf is one part of my stack. Pull one out to see where I used it.</p>
            <SkillsBlock />
          </>
        )}
        {view === 'printer' && <CvBlock />}
        {view === 'coffee' && <AboutBlock />}
        {view === 'mail' && <ContactBlock />}
        {view === 'monitor' && <MonitorOS inPanel />}
        {view === 'phone' && <PhoneOS inPanel />}
      </div>
    </aside>
  );
}

export default function Room({ entered, onProgress, onReady, onExit }: Props) {
  const view = useRoom((s) => s.view);
  const dayMode = useRoom((s) => s.dayMode);
  const { progress } = useProgress();
  const [compact, setCompact] = useState(false);
  const [sharp, setSharp] = useState(true); // full pixel density until the device can't keep up

  useEffect(() => onProgress(progress), [progress, onProgress]);

  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const small = matchMedia('(max-width: 820px), (max-height: 520px)');
    const sync = () => {
      room.set({ reduced: mq.matches });
      setCompact(small.matches);
    };
    sync();
    mq.addEventListener('change', sync);
    small.addEventListener('change', sync);
    return () => {
      mq.removeEventListener('change', sync);
      small.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') room.go('overview');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Back to the overview whenever the room closes, so it reopens cleanly.
  useEffect(() => () => room.set({ view: 'overview', arrived: true, book: null, hovered: null }), []);

  return (
    <div className={`room${entered ? ' room-on' : ''}`}>
      <Canvas
        className="room-canvas"
        shadows
        dpr={sharp ? [1, 1.75] : 1}
        camera={{ fov: 40, near: 0.03, far: 60, position: VIEWS.intro.pos }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onPointerMissed={() => room.get().view !== 'overview' && room.get().arrived && room.go('overview')}
      >
        {entered && <PerformanceMonitor onDecline={() => setSharp(false)} />}
        <Scene entered={entered} compact={compact} onReady={onReady} />
      </Canvas>

      {entered && (
        <>
          <header className="hud-top">
            <button type="button" className="hud-brand" onClick={() => room.go('overview')} aria-label="Dagim Bekele, back to the whole room">
              <img src="/img/me/portrait.webp" alt="" width={40} height={40} />
              <span className="hud-brand-text">
                <b>Dagim Bekele</b>
                <span>Software engineer in Addis Ababa</span>
              </span>
            </button>
            <div className="hud-actions">
              <div className="hud-day" role="radiogroup" aria-label="Time of day">
                {DAY.map(({ mode, icon: Icon, label }) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={dayMode === mode}
                    aria-label={label}
                    title={label}
                    onClick={() => room.set({ dayMode: mode })}
                  >
                    <Icon size={17} strokeWidth={2.2} aria-hidden />
                  </button>
                ))}
              </div>
              <a className="hud-cv" href={profile.cv.href} download={profile.cv.file} aria-label="Download CV">
                <Download size={17} strokeWidth={2.4} aria-hidden />
                <span>Download CV</span>
              </a>
              <button type="button" className="hud-exit" onClick={onExit}>
                Quick version
              </button>
            </div>
          </header>

          <nav className="hud-dock" aria-label="Go to">
            {NAV.map(({ view: n, icon: Icon }) => (
              <button key={n} type="button" aria-current={view === n} onClick={() => room.go(n)}>
                <Icon size={20} strokeWidth={2} aria-hidden />
                <span>{VIEW_LABEL[n]}</span>
              </button>
            ))}
          </nav>

          <p className={`hud-hint hud-hint-${view}`} key={view}>
            {HINTS[view] ?? 'Press Esc or click empty space to step back.'}
          </p>

          <Panel view={view} compact={compact} />
        </>
      )}
    </div>
  );
}
