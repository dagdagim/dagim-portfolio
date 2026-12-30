'use client';
import Image from 'next/image';
import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react';

// Pieces of the things Dagim has built, stuck around his cut-out. They drift with the cursor and can be dragged.
type Sticker = { id: string; x: number; y: number; r: number; depth: number; node: React.ReactNode; cls?: string };

const STICKERS: Sticker[] = [
  {
    id: 'ticket', x: 2, y: 14, r: -8, depth: 26, cls: 'st-ticket',
    node: (
      <>
        <span className="st-ticket-main">
          <small>Geez Bid entry</small>
          <b>2026 BYD Tang</b>
        </span>
        <span className="st-ticket-stub">
          <b>50</b>
          <small>ETB</small>
        </span>
      </>
    ),
  },
  {
    id: 'ekub', x: 74, y: 6, r: 10, depth: 40, cls: 'st-ekub',
    node: <span lang="am">እቁብ</span>,
  },
  {
    id: 'notify', x: 62, y: 58, r: 4, depth: 18, cls: 'st-notify',
    node: (
      <>
        <b>Digital Ekub</b>
        <span>Round 4: your turn to take the pot.</span>
      </>
    ),
  },
  {
    id: 'paid', x: -4, y: 54, r: -5, depth: 34, cls: 'st-paid',
    node: (
      <>
        <span className="st-check" aria-hidden="true" />
        Paid with Telebirr
      </>
    ),
  },
  {
    id: 'code', x: -6, y: 86, r: 3, depth: 12, cls: 'st-code',
    node: (
      <code>
        <span className="k">const</span> winner = <span className="f">lowestUnique</span>(lot.bids)
      </code>
    ),
  },
  {
    id: 'flutter', x: 80, y: 38, r: -12, depth: 46, cls: 'st-chip st-chip-blue',
    node: 'Flutter',
  },
  {
    id: 'next', x: 70, y: 84, r: 8, depth: 30, cls: 'st-chip st-chip-ink',
    node: 'Next.js',
  },
];

export default function Stickers() {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const offsets = useRef<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    const el = stage.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = el.closest('.qhero') as HTMLElement | null;
    if (!host) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = host.getBoundingClientRect();
        el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
    };
    host.addEventListener('pointermove', move);
    return () => {
      host.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);

  const down = (id: string) => (e: RPointerEvent<HTMLDivElement>) => {
    const o = offsets.current[id] ?? { x: 0, y: 0 };
    drag.current = { id, sx: e.clientX, sy: e.clientY, ox: o.x, oy: o.y };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.classList.add('is-dragging');
  };
  const moveSticker = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const x = d.ox + e.clientX - d.sx;
    const y = d.oy + e.clientY - d.sy;
    offsets.current[d.id] = { x, y };
    e.currentTarget.style.setProperty('--dx', `${x}px`);
    e.currentTarget.style.setProperty('--dy', `${y}px`);
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    drag.current = null;
    e.currentTarget.classList.remove('is-dragging');
  };

  return (
    <div className="stage" ref={stage}>
      <div className="sun" aria-hidden="true" />
      <Image
        src="/img/me/standee.webp"
        alt="Cartoon of Dagim in a black suit, holding a laptop and a cup of coffee"
        width={868}
        height={900}
        priority
        sizes="(min-width: 1024px) 34vw, 70vw"
        className="stage-me"
      />
      <div className="stickers" aria-hidden="true">
        {STICKERS.map((s, i) => (
          <div
            key={s.id}
            className={`st ${s.cls ?? ''}`}
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              ['--r' as string]: `${s.r}deg`,
              ['--depth' as string]: s.depth,
              ['--i' as string]: i,
            }}
            onPointerDown={down(s.id)}
            onPointerMove={moveSticker}
            onPointerUp={up}
            onPointerCancel={up}
          >
            {s.node}
          </div>
        ))}
      </div>
      <p className="stage-hint" aria-hidden="true">Drag the stickers around</p>
    </div>
  );
}
