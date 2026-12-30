'use client';
import { useEffect, useRef } from 'react';

const canScroll = (el: Element) =>
  el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);

/** Smooth step for a button. The browser's own smooth scrolling doesn't run inside the 3D layer either. */
export function glideBy(el: HTMLElement, dy: number, instant: boolean) {
  const from = el.scrollTop;
  if (instant) {
    el.scrollTop = from + dy;
    return;
  }
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / 380));
    el.scrollTop = from + dy * (1 - (1 - k) ** 3);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * The phone and the monitor are HTML inside a 3D transform that is thousands of times smaller than the page.
 * Browsers send the wheel and touch events there but don't scroll it, so the scrolling is done here.
 * `mouseDrag` also lets a mouse pull the content, the way a finger does on a phone.
 */
export function useHandScroll<T extends HTMLElement>(on: boolean, mouseDrag = false) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !on) return;
    let box: Element | null = null; // what is being scrolled
    let goal = 0;
    let raf = 0;
    const drag = { id: -1, y: 0, start: 0, moved: false, t: 0, v: 0 };

    const find = (from: EventTarget | null) => {
      let el = from instanceof Element ? from : null;
      while (el && root.contains(el)) {
        if (canScroll(el)) return el;
        el = el.parentElement;
      }
      return null;
    };
    // screen pixels to the layer's own pixels
    const zoom = () => root.offsetHeight / Math.max(1, root.getBoundingClientRect().height);
    const clamp = (y: number) => (box ? Math.min(Math.max(y, 0), box.scrollHeight - box.clientHeight) : 0);
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const glide = () => {
      if (!box) return stop();
      const left = goal - box.scrollTop;
      if (Math.abs(left) < 1.5) {
        box.scrollTop = goal;
        return stop();
      }
      box.scrollTop += left * 0.28 + Math.sign(left) * 0.5;
      raf = requestAnimationFrame(glide);
    };
    const glideTo = (y: number) => {
      goal = clamp(y);
      if (!raf) raf = requestAnimationFrame(glide);
    };

    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // page zoom
      const el = find(e.target);
      if (!el) return;
      e.preventDefault();
      if (el !== box) stop();
      box = el;
      const step = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientHeight : 1;
      glideTo((raf ? goal : el.scrollTop) + e.deltaY * step * zoom());
    };
    const down = (e: PointerEvent) => {
      drag.moved = false;
      if (!e.isPrimary || e.button !== 0 || (e.pointerType === 'mouse' && !mouseDrag)) return;
      const el = find(e.target);
      if (!el) return;
      stop();
      box = el;
      Object.assign(drag, { id: e.pointerId, y: e.clientY, start: e.clientY, t: e.timeStamp, v: 0 });
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== drag.id || !box) return;
      if (!drag.moved && Math.abs(e.clientY - drag.start) < 6) return;
      drag.moved = true;
      const dy = (drag.y - e.clientY) * zoom();
      box.scrollTop = clamp(box.scrollTop + dy);
      drag.v = dy / Math.max(8, e.timeStamp - drag.t);
      drag.y = e.clientY;
      drag.t = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== drag.id) return;
      drag.id = -1;
      if (drag.moved && box && e.timeStamp - drag.t < 80) glideTo(box.scrollTop + drag.v * 180);
    };
    // letting go after a pull must not open the app under the finger
    const click = (e: MouseEvent) => {
      if (!drag.moved) return;
      drag.moved = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const noDrag = (e: Event) => mouseDrag && e.preventDefault();

    root.addEventListener('wheel', wheel, { passive: false });
    root.addEventListener('pointerdown', down);
    root.addEventListener('click', click, true);
    root.addEventListener('dragstart', noDrag);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      stop();
      root.removeEventListener('wheel', wheel);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('click', click, true);
      root.removeEventListener('dragstart', noDrag);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [on, mouseDrag]);
  return ref;
}
