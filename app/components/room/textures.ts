'use client';
import * as THREE from 'three';

// Every texture in the room is drawn here, in code. No downloaded art.

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return { c, ctx };
}

function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function fontFamily(varName: '--font-archivo' | '--font-ethiopic', fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

/* ---------- Monitor: an editor that types real-looking code ---------- */
const CODE = [
  ['k', '@Cron', 'p', "('*/5 * * * *')"],
  ['k', 'async ', 'f', 'settleLots', 'p', '() {'],
  ['p', '  const ', 'v', 'due', 'p', ' = await this.lots.', 'f', 'closingBefore', 'p', '(now());'],
  ['p', '  for (const ', 'v', 'lot', 'p', ' of ', 'v', 'due', 'p', ') {'],
  ['c', '    // lowest amount that exactly one person picked'],
  ['p', '    const ', 'v', 'winner', 'p', ' = ', 'f', 'lowestUnique', 'p', '(lot.bids);'],
  ['p', '    await this.', 'f', 'payout', 'p', '(lot, ', 'v', 'winner', 'p', ');'],
  ['p', '    this.', 'f', 'notify', 'p', "(winner.user, 'ሽልማትዎ ደርሷል');"],
  ['p', '  }'],
  ['p', '}'],
  ['p', ''],
  ['k', 'Widget ', 'f', 'build', 'p', '(BuildContext ', 'v', 'context', 'p', ') {'],
  ['p', '  return ', 'f', 'TicketCard', 'p', '('],
  ['p', '    prize: ', 's', "'2026 BYD Tang'", 'p', ','],
  ['p', '    price: ', 'n', '50', 'p', ', currency: ', 's', "'ETB'", 'p', ','],
  ['p', '  );'],
  ['p', '}'],
];
const CODE_COLORS: Record<string, string> = {
  k: '#FF8FB1', f: '#7FD1FF', v: '#F1E8D8', p: '#B9B2D9', c: '#6F6A98', s: '#9EE6A0', n: '#FFB03B',
};

export type ScreenPreview = { id: string; name: string; kind: string; url: string; color: string; img: string; cmd: string };

export function makeCodeScreen(previews: ScreenPreview[] = []) {
  const W = 1024, H = 612;
  const { c, ctx } = canvas(W, H);
  const t = tex(c);
  const mono = 'ui-monospace, "Cascadia Code", Consolas, monospace';
  const totalChars = CODE.reduce((n, line) => n + line.filter((_, i) => i % 2).join('').length, 0);
  let typed = 0;
  let last = 0;
  let query: SearchQuery | null = null;
  let queryAt = -100;
  let previewAt = -1; // when the pointer came over the screen, -1 when it is away
  const imgs = new Map<string, HTMLImageElement>();
  const PREVIEW_SECONDS = 4.5;
  const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

  function drawPreview(time: number) {
    const sans = fontFamily('--font-archivo', 'sans-serif');
    const el = time - previewAt;
    const i = Math.floor(el / PREVIEW_SECONDS) % previews.length;
    const p = previews[i];
    const lt = el % PREVIEW_SECONDS;
    // background: the project's colour, dark
    ctx.fillStyle = '#0E0D2B';
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * 0.72, H * 0.5, 20, W * 0.72, H * 0.5, 520);
    g.addColorStop(0, p.color);
    g.addColorStop(1, 'rgba(14,13,43,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    // terminal line typing the launch command
    ctx.font = `20px ${mono}`;
    ctx.fillStyle = '#8E89B8';
    const cmd = p.cmd.slice(0, Math.floor(lt * 40));
    ctx.fillText('$ ' + cmd, 56, 90);
    if (lt > 0.9) {
      ctx.fillStyle = '#5FE0C8';
      ctx.fillText('✓ running on a phone in Addis', 56, 122);
    }
    // name, kind and address slide in
    const k = ease((lt - 0.9) / 0.6);
    ctx.globalAlpha = k;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 64px ${sans}`;
    ctx.fillText(p.name, 56 - (1 - k) * 30, 250);
    ctx.font = `500 26px ${sans}`;
    ctx.fillStyle = '#C9C2D8';
    ctx.fillText(p.kind, 56 - (1 - k) * 30, 296);
    ctx.font = `20px ${mono}`;
    ctx.fillStyle = '#FFCD1F';
    ctx.fillText(p.url, 56 - (1 - k) * 30, 340);
    ctx.fillStyle = '#FFCD1F';
    ctx.beginPath();
    ctx.roundRect(56, 400, 290, 58, 29);
    ctx.fill();
    ctx.fillStyle = '#101935';
    ctx.font = `800 24px ${sans}`;
    ctx.fillText('Click to open it', 84, 437);
    ctx.globalAlpha = 1;
    // the phone rises in with the real app screen
    const up = ease((lt - 0.5) / 0.7);
    const pw = 230, ph = 470, px = 660, py = 70 + (1 - up) * 520;
    ctx.fillStyle = '#05050A';
    ctx.beginPath();
    ctx.roundRect(px - 10, py - 10, pw + 20, ph + 20, 38);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 28);
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(px, py, pw, ph);
    let im = imgs.get(p.img);
    if (!im) {
      im = new Image();
      im.src = p.img;
      imgs.set(p.img, im);
    }
    if (im.complete && im.naturalWidth) {
      const r = Math.max(pw / im.naturalWidth, ph / im.naturalHeight);
      ctx.drawImage(im, px, py, im.naturalWidth * r, im.naturalHeight * r);
    }
    ctx.restore();
    ctx.fillStyle = '#05050A';
    ctx.beginPath();
    ctx.roundRect(px + pw / 2 - 40, py + 8, 80, 18, 9);
    ctx.fill();
    // which app of how many
    previews.forEach((_, j) => {
      ctx.fillStyle = j === i ? '#FFCD1F' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.roundRect(56 + j * 26, H - 60, j === i ? 20 : 10, 10, 5);
      ctx.fill();
    });
    t.needsUpdate = true;
  }

  function drawSearch(time: number, el: number) {
    const sans = fontFamily('--font-archivo', 'sans-serif');
    ctx.fillStyle = '#F4F6FC';
    ctx.fillRect(0, 0, W, H);
    // browser chrome
    ctx.fillStyle = '#E3E8F4';
    ctx.fillRect(0, 0, W, 44);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(26 + i * 22, 22, 7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(110, 9, 520, 27, 13);
    ctx.fill();
    ctx.fillStyle = '#4A5478';
    ctx.font = `500 15px ${sans}`;
    ctx.fillText('search.dagiapps.pro.et', 128, 28);
    // logo
    const logo = ['D', 'a', 'g', 'i', ' ', 'S', 'e', 'a', 'r', 'c', 'h'];
    const cols = ['#2346E0', '#D9412E', '#FFB703', '#2346E0', '#000', '#19A463', '#D9412E', '#2346E0', '#7A4CF0', '#19A463', '#D9412E'];
    ctx.font = `900 46px ${sans}`;
    let lx = 70;
    logo.forEach((ch, i) => {
      ctx.fillStyle = cols[i];
      ctx.fillText(ch, lx, 118);
      lx += ctx.measureText(ch).width;
    });
    // search box with the query typing in
    const q = query!;
    const shown = q.q.slice(0, Math.floor(Math.max(0, el - 0.3) * 16));
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#2346E0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(70, 140, 700, 58, 29);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#101935';
    ctx.font = `500 26px ${sans}`;
    ctx.fillText(shown, 104, 178);
    if (shown.length < q.q.length || Math.floor(time * 2.5) % 2 === 0) {
      ctx.fillStyle = '#2346E0';
      ctx.fillRect(106 + ctx.measureText(shown).width, 156, 3, 28);
    }
    ctx.fillStyle = '#2346E0';
    ctx.beginPath();
    ctx.roundRect(790, 140, 150, 58, 29);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 22px ${sans}`;
    ctx.fillText('Search', 828, 177);
    // results, one by one once the query is in
    const typedFor = q.q.length / 16 + 0.5;
    if (el > typedFor) {
      ctx.fillStyle = '#4A5478';
      ctx.font = `500 17px ${sans}`;
      ctx.fillText(`About ${q.results.length} results (0.0${q.results.length + 2} seconds)`, 72, 232);
      q.results.forEach((r, i) => {
        const t = el - typedFor - i * 0.25;
        if (t <= 0) return;
        const a = Math.min(1, t * 4);
        const y = 252 + i * 76 + (1 - a) * 12;
        ctx.globalAlpha = a;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.roundRect(72, y + 6, 46, 46, 12);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `900 24px ${sans}`;
        ctx.fillText(r.name.slice(0, 1), 86, y + 38);
        ctx.fillStyle = '#19A463';
        ctx.font = `500 15px ${sans}`;
        ctx.fillText(r.url, 134, y + 16);
        ctx.fillStyle = '#1A33A8';
        ctx.font = `800 24px ${sans}`;
        ctx.fillText(r.name, 134, y + 42);
        ctx.fillStyle = '#4A5478';
        ctx.font = `500 17px ${sans}`;
        ctx.fillText(r.kind, 134 + ctx.measureText(r.name).width + 0 + 14, y + 42);
        ctx.globalAlpha = 1;
      });
      if (el > typedFor + q.results.length * 0.25 + 0.6) {
        const pulse = 0.8 + Math.sin(time * 3) * 0.2;
        ctx.fillStyle = `rgba(255,205,31,${pulse})`;
        ctx.beginPath();
        ctx.roundRect(W - 420, H - 86, 386, 56, 28);
        ctx.fill();
        ctx.fillStyle = '#101935';
        ctx.font = `800 23px ${sans}`;
        ctx.fillText('Click the screen to open it', W - 392, H - 50);
      }
    }
    t.needsUpdate = true;
  }

  function draw(time: number, hint: boolean) {
    const el = time - queryAt;
    if (query && el < SEARCH_SECONDS) {
      drawSearch(time, el);
      return;
    }
    if (previewAt >= 0 && previews.length) {
      drawPreview(time);
      return;
    }
    ctx.fillStyle = '#15143A';
    ctx.fillRect(0, 0, W, H);
    // title bar and tabs
    ctx.fillStyle = '#0E0D2B';
    ctx.fillRect(0, 0, W, 44);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(26 + i * 22, 22, 7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#25235A';
    ctx.fillRect(100, 8, 210, 36);
    ctx.font = `500 17px ${mono}`;
    ctx.fillStyle = '#F1E8D8';
    ctx.fillText('settlement.service.ts', 116, 32);
    ctx.fillStyle = '#8E89B8';
    ctx.fillText('ticket_card.dart', 330, 32);
    // sidebar
    ctx.fillStyle = '#1A1946';
    ctx.fillRect(0, 44, 56, H - 44);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i === 0 ? '#FFB03B' : '#4B4785';
      ctx.fillRect(18, 70 + i * 50, 20, 20);
    }
    // code
    ctx.font = `20px ${mono}`;
    let left = typed;
    let caretDone = false;
    let y = 84;
    CODE.forEach((line, li) => {
      ctx.fillStyle = '#4B4785';
      ctx.fillText(String(li + 1).padStart(2, ' '), 70, y);
      let x = 112;
      for (let i = 0; i < line.length; i += 2) {
        const kind = line[i], text = line[i + 1];
        const shown = Math.max(0, Math.min(text.length, left));
        left -= text.length;
        ctx.fillStyle = CODE_COLORS[kind];
        const s = text.slice(0, shown);
        ctx.fillText(s, x, y);
        if (!caretDone && shown < text.length) {
          caretDone = true;
          if (Math.floor(time * 2.5) % 2 === 0) {
            ctx.fillStyle = '#FFB03B';
            ctx.fillRect(x + ctx.measureText(s).width + 1, y - 18, 3, 23);
          }
        }
        x += ctx.measureText(text).width;
      }
      y += 30;
    });
    // status bar
    ctx.fillStyle = '#FFB03B';
    ctx.fillRect(0, H - 30, W, 30);
    ctx.fillStyle = '#2A1A05';
    ctx.font = `600 16px ${mono}`;
    ctx.fillText('main ✓   NestJS · Flutter   UTF-8', 16, H - 10);
    if (hint) {
      const pulse = 0.75 + Math.sin(time * 3) * 0.25;
      ctx.fillStyle = `rgba(255,176,59,${0.92 * pulse})`;
      const bw = 380, bh = 64, bx = W - bw - 34, by = H - bh - 54;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 14);
      ctx.fill();
      ctx.fillStyle = '#2A1A05';
      ctx.font = `700 26px ${fontFamily('--font-archivo', 'sans-serif')}`;
      ctx.fillText('Click the screen to open', bx + 26, by + 41);
    }
    t.needsUpdate = true;
  }

  return {
    texture: t,
    update(time: number, hint: boolean) {
      if (time - last < 0.07) return;
      last = time;
      typed += 2;
      if (typed > totalChars + 60) typed = 0;
      draw(time, hint);
    },
    /** Pointer over the screen: show his apps launching instead of code. */
    preview(on: boolean, time: number) {
      if (on && previewAt < 0) previewAt = time;
      if (!on) previewAt = -1;
    },
    search(q: SearchQuery, time: number) {
      query = q;
      queryAt = time;
    },
    /** The top result while the results are on screen, so a click can open it. */
    pick(time: number) {
      if (previewAt >= 0 && previews.length && !(query && time - queryAt < SEARCH_SECONDS)) {
        return previews[Math.floor((time - previewAt) / PREVIEW_SECONDS) % previews.length].id;
      }
      return query && time - queryAt < SEARCH_SECONDS && time - queryAt > query.q.length / 16 + 0.5 ? query.results[0]?.id ?? null : null;
    },
    /** How many characters of the query are typed by now, for the keyboard. */
    typing(time: number) {
      if (!query) return -1;
      const el = time - queryAt;
      return el < 0.3 || el > query.q.length / 16 + 0.3 ? -1 : Math.floor((el - 0.3) * 16);
    },
  };
}

export type SearchQuery = { q: string; results: { id: string; name: string; kind: string; url: string; color: string }[] };
export const SEARCH_SECONDS = 11;

/* ---------- Phone lock screen ---------- */
export function makePhoneScreen() {
  const W = 360, H = 740;
  const { c, ctx } = canvas(W, H);
  const t = tex(c);
  const sans = fontFamily('--font-archivo', 'sans-serif');
  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2B2970');
    g.addColorStop(1, '#C8452F');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const now = new Date(Date.now() + (new Date().getTimezoneOffset() + 180) * 60000);
    ctx.fillStyle = '#F1E8D8';
    ctx.textAlign = 'center';
    ctx.font = `800 96px ${sans}`;
    ctx.fillText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, W / 2, 190);
    ctx.font = `500 22px ${sans}`;
    ctx.fillText('Addis Ababa', W / 2, 230);
    ctx.textAlign = 'left';
    const cards = [
      ['Geez Bid', 'Lot 021 closes tonight. Your bid is in.'],
      ['Digital Ekub', 'Round 4: it is your turn to take the pot.'],
    ];
    cards.forEach(([app, msg], i) => {
      const y = 300 + i * 120;
      ctx.fillStyle = 'rgba(241,232,216,0.9)';
      ctx.beginPath();
      ctx.roundRect(22, y, W - 44, 100, 20);
      ctx.fill();
      ctx.fillStyle = '#1C1B3F';
      ctx.font = `700 22px ${sans}`;
      ctx.fillText(app, 42, y + 38);
      ctx.font = `400 19px ${sans}`;
      ctx.fillText(msg, 42, y + 72, W - 84);
    });
    ctx.fillStyle = 'rgba(241,232,216,0.85)';
    ctx.textAlign = 'center';
    ctx.font = `600 22px ${sans}`;
    ctx.fillText('Tap to see my Flutter apps', W / 2, H - 70);
    ctx.fillRect(W / 2 - 60, H - 30, 120, 6);
    ctx.textAlign = 'left';
    t.needsUpdate = true;
  }
  draw();
  return { texture: t, redraw: draw };
}

/* ---------- Neon sign: ዳግም in Ge'ez ---------- */
export async function makeNeon() {
  const W = 1024, H = 420;
  const { c, ctx } = canvas(W, H);
  const fam = fontFamily('--font-ethiopic', 'Nyala, Ebrima, sans-serif');
  try {
    await document.fonts.load(`700 260px ${fam}`, 'ዳግም');
  } catch {}
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 250px ${fam}`;
  for (const [blur, col] of [[60, 'rgba(255,92,140,0.9)'], [28, 'rgba(255,120,160,1)'], [10, 'rgba(255,190,210,1)']] as const) {
    ctx.shadowBlur = blur;
    ctx.shadowColor = col;
    ctx.fillStyle = col;
    ctx.fillText('ዳግም', W / 2, H / 2 + 10);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFF2F6';
  ctx.font = `700 244px ${fam}`;
  ctx.fillText('ዳግም', W / 2, H / 2 + 10);
  return tex(c);
}

/* ---------- Tilet rug ---------- */
export function makeRug() {
  const W = 1024, H = 680;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = '#EDE2CC';
  ctx.fillRect(0, 0, W, H);
  // woven noise
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(120,90,50,${Math.random() * 0.06})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 3, 1);
  }
  const band = (y: number, h: number) => {
    ctx.fillStyle = '#2E9A6E';
    ctx.fillRect(0, y, W, 8);
    ctx.fillRect(0, y + h - 8, W, 8);
    const cols = ['#C8452F', '#FFB03B', '#3C6FD1', '#FFB03B'];
    const s = h - 16;
    for (let x = 0, i = 0; x < W; x += s, i++) {
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + s / 2, y + 8);
      ctx.lineTo(x + s, y + h / 2);
      ctx.lineTo(x + s / 2, y + h - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#EDE2CC';
      ctx.fillRect(x + s / 2 - 4, y + h / 2 - 4, 8, 8);
    }
  };
  band(40, 70);
  band(H - 110, 70);
  // central cross motif, the Ethiopian processional cross reduced to a lattice
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = '#C8452F';
  ctx.lineWidth = 10;
  for (let r = 0; r < 4; r++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeRect(-24, 30, 48, 90);
    ctx.strokeRect(-12, 120, 24, 24);
  }
  ctx.strokeStyle = '#3C6FD1';
  ctx.strokeRect(-30, -30, 60, 60);
  ctx.restore();
  // fringe
  ctx.fillStyle = '#D9CBB0';
  for (let x = 0; x < W; x += 9) {
    ctx.fillRect(x, 0, 4, 18);
    ctx.fillRect(x, H - 18, 4, 18);
  }
  return tex(c);
}

/* ---------- Window: Addis Ababa at night ---------- */
export function makeNightView() {
  const W = 1024, H = 768;
  const { c, ctx } = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0B0A2A');
  g.addColorStop(0.55, '#2A2366');
  g.addColorStop(0.85, '#7A3E6E');
  g.addColorStop(1, '#C06A4F');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`;
    const s = Math.random() < 0.9 ? 1.5 : 3;
    ctx.fillRect(Math.random() * W, Math.random() * H * 0.6, s, s);
  }
  // moon
  ctx.fillStyle = '#FFF3D6';
  ctx.shadowColor = '#FFE2A0';
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.arc(W * 0.74, H * 0.2, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // hills (Entoto) and the city
  ctx.fillStyle = '#16123A';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.62);
  for (let x = 0; x <= W; x += 32) ctx.lineTo(x, H * 0.6 - Math.sin(x / 140) * 40 - Math.sin(x / 47) * 10);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.fill();
  let x = 0;
  while (x < W) {
    const bw = 30 + Math.random() * 70;
    const bh = 60 + Math.random() * (Math.random() < 0.12 ? 260 : 150);
    ctx.fillStyle = '#100D2C';
    ctx.fillRect(x, H - bh, bw, bh);
    for (let wy = H - bh + 10; wy < H - 10; wy += 16) {
      for (let wx = x + 6; wx < x + bw - 8; wx += 12) {
        if (Math.random() < 0.35) {
          ctx.fillStyle = Math.random() < 0.8 ? 'rgba(255,190,90,0.85)' : 'rgba(150,200,255,0.8)';
          ctx.fillRect(wx, wy, 5, 7);
        }
      }
    }
    x += bw + 4;
  }
  return tex(c);
}

/* ---------- Book spines ---------- */
export function makeSpine(title: string, color: string) {
  const W = 128, H = 512;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, 30, W, 10);
  ctx.fillRect(0, H - 40, W, 10);
  ctx.save();
  ctx.translate(W / 2 + 12, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#FFF8EC';
  ctx.textAlign = 'center';
  let size = 46;
  ctx.font = `800 ${size}px ${fontFamily('--font-archivo', 'sans-serif')}`;
  while (ctx.measureText(title).width > H - 110 && size > 20) {
    size -= 2;
    ctx.font = `800 ${size}px ${fontFamily('--font-archivo', 'sans-serif')}`;
  }
  ctx.fillText(title, 0, 0);
  ctx.restore();
  return tex(c);
}

/* ---------- Clock face ---------- */
export function makeClockFace() {
  const S = 512;
  const { c, ctx } = canvas(S, S);
  ctx.fillStyle = '#F1E8D8';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C8452F';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1C1B3F';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = S / 2 - 46, big = i % 3 === 0;
    ctx.save();
    ctx.translate(S / 2 + Math.sin(a) * r1, S / 2 - Math.cos(a) * r1);
    ctx.rotate(a);
    ctx.fillRect(-(big ? 7 : 4), -(big ? 22 : 12), big ? 14 : 8, big ? 44 : 24);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.font = `800 36px ${fontFamily('--font-archivo', 'sans-serif')}`;
  ctx.fillText('Addis Ababa', S / 2, S / 2 + 100);
  ctx.font = `600 26px ${fontFamily('--font-archivo', 'sans-serif')}`;
  ctx.fillStyle = '#C8452F';
  ctx.fillText('UTC+3, where I work', S / 2, S / 2 + 136);
  ctx.font = `700 30px ${fontFamily('--font-ethiopic', 'Nyala')}`;
  ctx.fillStyle = '#1C1B3F';
  ctx.fillText('አዲስ አበባ', S / 2, S / 2 - 86);
  return tex(c);
}

/* ---------- Diploma ---------- */
export function makeDiploma() {
  const W = 640, H = 480;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = '#FBF5E8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#C9A227';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.fillStyle = '#1C1B3F';
  ctx.textAlign = 'center';
  const f = fontFamily('--font-archivo', 'serif');
  ctx.font = `600 26px ${f}`;
  ctx.fillText('Adama Science and Technology University', W / 2, 110);
  ctx.font = `800 52px ${f}`;
  ctx.fillText('BSc Software', W / 2, 205);
  ctx.fillText('Engineering', W / 2, 262);
  ctx.font = `500 26px ${f}`;
  ctx.fillText('Dagim Bekele, 2025', W / 2, 330);
  ctx.fillStyle = '#C8452F';
  ctx.beginPath();
  ctx.arc(W / 2, 400, 30, 0, Math.PI * 2);
  ctx.fill();
  return tex(c);
}

/* ---------- Soft sprite (steam, glow) ---------- */
export function makeSoftDot() {
  const S = 128;
  const { c, ctx } = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return tex(c, false);
}

export function makeLetter(ch: string, color = '#F1E8D8') {
  const S = 128;
  const { c, ctx } = canvas(S, S);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 96px ${fontFamily('--font-archivo', 'sans-serif')}`;
  ctx.fillText(ch, S / 2, S / 2 + 4);
  return tex(c);
}

/* ---------- Window: Addis Ababa by day ---------- */
export function makeDayView() {
  const W = 1024, H = 768;
  const { c, ctx } = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#4F9BF0');
  g.addColorStop(0.5, '#9CCBFF');
  g.addColorStop(0.75, '#DDEEFF');
  g.addColorStop(1, '#F6E7C8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // sun
  const sg = ctx.createRadialGradient(W * 0.28, H * 0.2, 10, W * 0.28, H * 0.2, 180);
  sg.addColorStop(0, 'rgba(255,250,220,1)');
  sg.addColorStop(0.25, 'rgba(255,236,170,0.9)');
  sg.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);
  // clouds
  const cloud = (x: number, y: number, s: number) => {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    [[0, 0, 1], [0.9, -0.35, 0.85], [1.8, 0, 0.95], [0.9, 0.2, 1.1]].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.ellipse(x + dx * 40 * s, y + dy * 40 * s, 52 * s * r, 34 * s * r, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  };
  cloud(560, 120, 1.1);
  cloud(860, 210, 0.8);
  cloud(140, 300, 0.7);
  // Entoto hills, far and near
  const hills = (base: number, amp: number, color: string, f: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, base - Math.sin(x / (140 * f)) * amp - Math.sin(x / (47 * f)) * amp * 0.25);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  hills(H * 0.58, 42, '#8DB59A', 1);
  hills(H * 0.64, 30, '#5E9A6F', 0.7);
  // the city: pale concrete, glass and the odd coloured block
  let x = -10;
  let i = 0;
  const tones = ['#F3EEE4', '#E2E6EE', '#D7DCE6', '#F6E3C6', '#CFE0F0', '#E9D3C2'];
  while (x < W) {
    const bw = 34 + ((i * 37) % 70);
    const tall = i % 9 === 4;
    const bh = 70 + ((i * 53) % 130) + (tall ? 190 : 0);
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, H - bh, bw, bh);
    ctx.fillStyle = 'rgba(16,25,53,0.07)';
    ctx.fillRect(x + bw - 6, H - bh, 6, bh);
    ctx.fillStyle = tall ? 'rgba(90,150,220,0.55)' : 'rgba(70,110,170,0.35)';
    for (let wy = H - bh + 12; wy < H - 8; wy += 15) {
      for (let wx = x + 6; wx < x + bw - 10; wx += 12) ctx.fillRect(wx, wy, 6, 8);
    }
    x += bw + 3;
    i++;
  }
  // a few acacia trees in front
  [[90, 0.9], [420, 1.1], [780, 0.8]].forEach(([tx, s]) => {
    ctx.fillStyle = '#4B3424';
    ctx.fillRect(tx - 4 * s, H - 70 * s, 8 * s, 70 * s);
    ctx.fillStyle = '#3F8A55';
    ctx.beginPath();
    ctx.ellipse(tx, H - 78 * s, 70 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  return tex(c);
}

/* ---------- A soft vertical beam: lamp cones and sun shafts ---------- */
export function makeBeam() {
  const W = 64, H = 256;
  const { c, ctx } = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const side = ctx.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.7, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, W, H);
  return tex(c, false);
}

/** The portrait side screen: a terminal with his API's logs and a git log scrolling past. */
const LOG_LINES: [string, string][] = [
  ['#8EE3C8', 'GET  /api/ekub/groups        200  41ms'],
  ['#8EE3C8', 'POST /api/ekub/draw          201  88ms'],
  ['#C9C2E8', '  winner picked: round 7 of 12'],
  ['#8EE3C8', 'GET  /api/bids?live=1        200  23ms'],
  ['#FFD166', 'WS   bid.placed  lot#214  ETB 18,500'],
  ['#8EE3C8', 'GET  /api/pharmacy/stock     200  35ms'],
  ['#7FD1FF', 'push sent to 1,204 devices'],
  ['#8EE3C8', 'POST /api/auth/otp           200  112ms'],
  ['#C9C2E8', 'cron: backup done (2.1 GB)'],
  ['#FF8A7A', 'WARN slow query 640ms, index added'],
  ['#8EE3C8', 'GET  /api/player/tracks      200  19ms'],
  ['#7FD1FF', 'deploy ok  build 3m12s'],
];
const GIT_LINES = [
  'feat: telebirr payouts for ekub',
  'fix: bid timer drift on android',
  'perf: cache product images',
  'feat: amharic search',
  'chore: flutter 3.32',
];

export function makeLogScreen() {
  const W = 360, H = 620;
  const { c, ctx } = canvas(W, H);
  const t = tex(c);
  const mono = 'ui-monospace, "Cascadia Code", Consolas, monospace';
  let last = -1;
  function draw(time: number) {
    ctx.fillStyle = '#0B0A24';
    ctx.fillRect(0, 0, W, H);
    // title bar
    ctx.fillStyle = '#17163F';
    ctx.fillRect(0, 0, W, 34);
    ['#FF6B5E', '#FFD166', '#3ECF8E'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(18 + i * 18, 17, 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = `14px ${mono}`;
    ctx.fillStyle = '#8A86C0';
    ctx.fillText('api  ~/ekub-server', 82, 22);
    // logs scroll up, one new line every 0.6 s
    const step = Math.floor(time / 0.6);
    const lineH = 22;
    ctx.font = `13px ${mono}`;
    for (let r = 0; r < 15; r++) {
      const [col, text] = LOG_LINES[(step + r) % LOG_LINES.length];
      const ts = new Date((step + r) * 600 + 8 * 3600e3).toISOString().slice(11, 19);
      ctx.fillStyle = '#5B5891';
      ctx.fillText(ts, 12, 60 + r * lineH);
      ctx.fillStyle = col;
      ctx.fillText(text.slice(0, 33), 84, 60 + r * lineH);
    }
    // git log underneath
    const gy = 60 + 15 * lineH + 8;
    ctx.fillStyle = '#17163F';
    ctx.fillRect(0, gy - 4, W, H - gy + 4);
    ctx.font = `14px ${mono}`;
    ctx.fillStyle = '#8A86C0';
    ctx.fillText('$ git log --oneline', 12, gy + 20);
    ctx.font = `13px ${mono}`;
    GIT_LINES.forEach((line, i) => {
      const hash = ((i * 2654435761 + 977) >>> 0).toString(16).slice(0, 7);
      ctx.fillStyle = '#FFB03B';
      ctx.fillText(hash, 12, gy + 46 + i * 21);
      ctx.fillStyle = '#E6E3FF';
      ctx.fillText(line.slice(0, 32), 82, gy + 46 + i * 21);
    });
    // cursor
    if (Math.floor(time * 2) % 2 === 0) {
      ctx.fillStyle = '#8EE3C8';
      ctx.fillRect(12, 60 + 15 * lineH - 14, 8, 15);
    }
    t.needsUpdate = true;
  }
  return {
    texture: t,
    update(time: number) {
      if (time - last < 0.25) return;
      last = time;
      draw(time);
    },
  };
}
