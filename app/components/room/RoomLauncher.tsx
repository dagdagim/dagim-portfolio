'use client';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BookOpen, Monitor, Printer, Smartphone } from 'lucide-react';

const Room = lazy(() => import('./Room'));

type Mode = 'off' | 'loading' | 'room';

const TRY = [
  { icon: Monitor, text: 'The computer opens my projects' },
  { icon: Smartphone, text: 'The phone has my Flutter apps' },
  { icon: BookOpen, text: 'The bookshelf shows my skills' },
  { icon: Printer, text: 'The printer prints my CV' },
];

export default function RoomLauncher() {
  const [mode, setMode] = useState<Mode>('off');
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const start = () => {
      if (document.documentElement.hasAttribute('data-room')) setMode((m) => (m === 'off' ? 'loading' : m));
    };
    start();
    window.addEventListener('dagi:room', start);
    return () => window.removeEventListener('dagi:room', start);
  }, []);

  const exit = useCallback(() => {
    try {
      localStorage.setItem('dagi-view', 'quick');
    } catch {}
    document.documentElement.removeAttribute('data-room');
    setMode('off');
    setReady(false);
    setProgress(0);
  }, []);

  const enter = useCallback(() => setMode('room'), []);

  useEffect(() => {
    if (mode !== 'loading') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && ready) enter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, ready, enter]);

  if (mode === 'off') return null;

  return (
    <div className="room-root">
      <Suspense fallback={null}>
        <Room
          entered={mode === 'room'}
          onProgress={setProgress}
          onReady={() => setReady(true)}
          onExit={exit}
        />
      </Suspense>

      {/* a Cycles render of the room (blender/render_poster.py), shown until the live scene is ready */}
      <div className={`splash-poster${ready ? ' splash-poster-off' : ''}`} aria-hidden="true" />
      <div className={`splash${mode === 'room' ? ' splash-gone' : ''}`} aria-hidden={mode === 'room'}>
        <div className="splash-panel">
          <div className="splash-who">
            <img src="/img/me/portrait.webp" alt="" width={48} height={48} />
            <span>
              <b>Dagim Bekele</b>
              <span>Software engineer in Addis Ababa</span>
            </span>
          </div>
          <h1 className="splash-title">Step inside my workspace.</h1>
          <p className="splash-note">A 3D desk with everything I&rsquo;ve shipped on it. Look around and click whatever catches your eye.</p>
          <ul className="splash-try">
            {TRY.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon size={20} strokeWidth={2} aria-hidden />
                {text}
              </li>
            ))}
          </ul>
          <p className="splash-fun">Also: type on the keyboard, poke the robot, and toot the train.</p>
          <div className="splash-load">
            <div
              className="splash-bar"
              role="progressbar"
              aria-label="Loading the room"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={ready ? 100 : Math.round(progress)}
            >
              <span style={{ transform: `scaleX(${ready ? 1 : Math.max(0.04, progress / 100)})` }} />
            </div>
            <span className="splash-pct">{ready ? 'Ready' : `${Math.round(progress)}%`}</span>
          </div>
          <div className="splash-actions">
            <button type="button" className="splash-enter" disabled={!ready} onClick={enter} autoFocus>
              {ready ? 'Enter the room' : 'Setting up the desk'}
              {ready && <kbd>Enter</kbd>}
            </button>
            <button type="button" className="splash-quick" onClick={exit}>
              Read the quick version instead
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
