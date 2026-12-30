'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { profile, projects, skillGroups, skillLabel, timeline, type Project } from '../../data/content';
import { room, useRoom } from './store';
import { glideBy, useHandScroll } from './handScroll';

function addisTime() {
  const d = new Date();
  const m = (d.getUTCHours() * 60 + d.getUTCMinutes() + 180) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function useClock() {
  const [t, setT] = useState(addisTime);
  useEffect(() => {
    const id = setInterval(() => setT(addisTime()), 15000);
    return () => clearInterval(id);
  }, []);
  return t;
}

/* ---------- Content blocks shared by the OS windows and the side panels ---------- */
export function ProjectDetail({ p }: { p: Project }) {
  return (
    <article className="pd">
      <div className="pd-media">
        {p.shot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.shot} alt={`${p.name} home screen`} loading="lazy" />
        ) : (
          <div className="pd-phones" style={{ background: p.accent }}>
            {(p.phones ?? []).map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt={i === 0 ? `${p.name} app screens` : ''} loading="lazy" />
            ))}
          </div>
        )}
      </div>
      <div className="pd-copy">
        <p className="pd-kind">
          {p.kind}, {p.year} · {p.platforms.join(', ')}
          {p.status && <span className="pd-status">{p.status}</span>}
        </p>
        <h3 className="pd-name">
          {p.name}
          {p.nameAm && <span lang="am"> {p.nameAm}</span>}
        </h3>
        <p className="pd-summary">{p.summary}</p>
        <ul className="pd-built">
          {p.built.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <p className="pd-stack">
          {p.skills.map((s) => (
            <span key={s}>{skillLabel(s)}</span>
          ))}
        </p>
        <p className="pd-links">
          {p.links.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          ))}
        </p>
      </div>
    </article>
  );
}

export function SkillsBlock() {
  const book = useRoom((s) => s.book);
  return (
    <div className="sk">
      {skillGroups.map((g) => {
        const open = book === g.id;
        return (
          <section key={g.id} className={`sk-group${open ? ' sk-open' : ''}`} style={{ ['--g' as string]: g.color }}>
            <button type="button" className="sk-head" aria-expanded={open} onClick={() => room.set({ book: open ? null : g.id })}>
              <span className="sk-title">{g.title}</span>
              <span className="sk-note">{g.note}</span>
            </button>
            <ul className="sk-list">
              {g.skills.map((s) => {
                const used = projects.filter((p) => p.skills.includes(s.id)).map((p) => p.name);
                return (
                  <li key={s.id}>
                    <strong>{s.label}</strong>
                    {open && used.length > 0 && <span className="sk-used">in {used.join(', ')}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function CvBlock() {
  return (
    <div className="cvb">
      <div className="cvb-copy">
        <p>One page: education, stack, projects and my backend internship.</p>
        <a className="btn btn-lamp btn-big" href={profile.cv.href} download={profile.cv.file}>
          Download CV
          <span className="btn-meta">PDF, {profile.cv.size}</span>
        </a>
        <a className="cvb-open" href={profile.cv.href} target="_blank" rel="noreferrer">
          Open it in a new tab
        </a>
      </div>
      <a className="cvb-sheet" href={profile.cv.href} target="_blank" rel="noreferrer" aria-label="Open the CV in a new tab">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/me/cv-page.webp" alt="First page of Dagim Bekele's CV" />
      </a>
    </div>
  );
}

export function AboutBlock() {
  return (
    <div className="ab">
      <p>
        I studied software engineering at Adama Science and Technology University and graduated in 2025. Since then
        I&rsquo;ve shipped products end to end: the Flutter app, the API behind it, the admin console the business runs
        on, and the payment flow in the middle.
      </p>
      <p>
        Most of it is built for Ethiopia, so it works with Telebirr, CBE Birr and Chapa, reads well in Amharic and
        English, and stays quick on a mid-range phone.
      </p>
      <ol className="ab-time">
        {timeline.map((t) => (
          <li key={t.when}>
            <b>{t.when}</b>
            <span>{t.what}</span>
          </li>
        ))}
      </ol>
      <dl className="ab-facts">
        {profile.facts.map((f) => (
          <div key={f.term}>
            <dt>{f.term}</dt>
            <dd>{f.detail}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ContactBlock() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="ct">
      <p>Tell me what it should do and who will use it. I work on Addis Ababa time, UTC+3.</p>
      <a className="ct-mail" href={`mailto:${profile.email}`}>
        {profile.email}
      </a>
      <div className="ct-row">
        <a className="btn btn-lamp" href={`mailto:${profile.email}`}>
          Write an email
        </a>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(profile.email);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {}
          }}
        >
          <span aria-live="polite">{copied ? 'Copied' : 'Copy address'}</span>
        </button>
      </div>
      <ul className="ct-links">
        {profile.links.map((l) => (
          <li key={l.href}>
            <a href={l.href} target="_blank" rel="noreferrer">
              {l.label} <span>@{l.handle}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- DagiOS: the desktop on the monitor ---------- */
type App = 'projects' | 'skills' | 'cv' | 'about' | 'contact';
const APPS: { id: App; label: string; glyph: string; color: string }[] = [
  { id: 'projects', label: 'All projects', glyph: 'P', color: '#FFB03B' },
  { id: 'skills', label: 'Skills', glyph: 'S', color: '#2E9A6E' },
  { id: 'cv', label: 'CV.pdf', glyph: 'CV', color: '#C8452F' },
  { id: 'about', label: 'About.txt', glyph: 'A', color: '#3C6FD1' },
  { id: 'contact', label: 'Contact', glyph: '@', color: '#D2648C' },
];

const GROUPS = [
  { id: 'featured', label: 'Main projects' },
  { id: 'app', label: 'More apps' },
  { id: 'earlier', label: 'Earlier, still live' },
] as const;

export function MonitorOS({ inPanel = false }: { inPanel?: boolean }) {
  const [app, setApp] = useState<App>('projects');
  const asked = useRoom((s) => s.project);
  const [pid, setPid] = useState(asked ?? projects[0].id);
  useEffect(() => {
    if (asked) {
      setPid(asked);
      setApp('projects');
    }
  }, [asked]);
  const clock = useClock();
  const project = projects.find((p) => p.id === pid) ?? projects[0];
  const title = APPS.find((a) => a.id === app)!.label;
  const root = useHandScroll<HTMLDivElement>(!inPanel);

  return (
    <div ref={root} className={`os${inPanel ? ' os-panel' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
      <div className="os-top">
        <span className="os-logo" lang="am">
          ዳ
        </span>
        <span className="os-brand">DagiOS</span>
        <span className="os-title">{title}</span>
        <span className="os-clock">Addis {clock}</span>
        {!inPanel && (
          <button type="button" className="os-exit" onClick={() => room.go('overview')}>
            Back to the room
          </button>
        )}
      </div>
      <div className="os-body">
        <nav className="os-dock" aria-label="Apps">
          {APPS.map((a) => (
            <button key={a.id} type="button" className="os-app" aria-current={app === a.id} onClick={() => setApp(a.id)}>
              <span className="os-icon" style={{ background: a.color }}>
                {a.glyph}
              </span>
              <span>{a.label}</span>
            </button>
          ))}
          <button type="button" className="os-app" onClick={() => room.go('phone')}>
            <span className="os-icon" style={{ background: '#1FA6B8' }}>
              ▯
            </span>
            <span>Phone apps</span>
          </button>
        </nav>
        <div className="os-window">
          {app === 'projects' && (
            <div className="os-projects">
              <ul className="os-list">
                {GROUPS.map((g) => (
                  <li key={g.id} className="os-list-group">
                    <span className="os-list-h">{g.label}</span>
                    <ul>
                      {projects
                        .filter((p) => p.group === g.id)
                        .map((p) => (
                          <li key={p.id}>
                            <button type="button" aria-current={p.id === pid} onClick={() => setPid(p.id)} style={{ ['--accent' as string]: p.accent }}>
                              {p.icon ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img className="os-list-icon" src={p.icon} alt="" />
                              ) : (
                                <span className="os-list-icon" aria-hidden="true">{p.name.slice(0, 1)}</span>
                              )}
                              <span className="os-list-text">
                                <span className="os-list-name">{p.name}</span>
                                <span className="os-list-kind">{p.kind}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                    </ul>
                  </li>
                ))}
              </ul>
              <div className="os-detail" key={project.id}>
                <ProjectDetail p={project} />
              </div>
            </div>
          )}
          {app === 'skills' && (
            <div className="os-pad">
              <SkillsBlock />
            </div>
          )}
          {app === 'cv' && (
            <div className="os-pad">
              <CvBlock />
            </div>
          )}
          {app === 'about' && (
            <div className="os-pad">
              <AboutBlock />
            </div>
          )}
          {app === 'contact' && (
            <div className="os-pad">
              <ContactBlock />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- The phone: Flutter apps ---------- */
/** A scrolling phone page that says so while there is more below. */
function PhonePage({ className, children }: { className: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || !inner.current) return;
    const check = () => setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 24);
    check();
    const ro = new ResizeObserver(check); // screenshots change the height when they load
    ro.observe(el);
    ro.observe(inner.current);
    el.addEventListener('scroll', check, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', check);
    };
  }, []);
  return (
    <div className={`ph-page${more ? ' ph-page-more' : ''}`}>
      <div ref={box} className={className}>
        <div ref={inner}>{children}</div>
      </div>
      <button
        type="button"
        className="ph-more"
        tabIndex={more ? 0 : -1}
        aria-hidden={!more}
        onClick={() => {
          const el = box.current;
          if (el) glideBy(el, el.clientHeight * 0.7, room.get().reduced);
        }}
      >
        Scroll for more
        <ChevronDown size={18} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  );
}

export function PhoneOS({ inPanel = false }: { inPanel?: boolean }) {
  const apps = projects.filter((p) => p.mobile || p.id === 'tobiya');
  const [shot, setShot] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const clock = useClock();
  const p = apps.find((a) => a.id === open);
  const root = useHandScroll<HTMLDivElement>(!inPanel, true);
  return (
    <div ref={root} className={`ph${inPanel ? ' ph-panel' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
      <div className="ph-status">
        <span>{clock}</span>
        <span>5G</span>
      </div>
      {!p ? (
        <PhonePage key="home" className="ph-home">
          <h3>Built with Flutter</h3>
          <p>{apps.length} apps on phones in Ethiopia. Tap one to see its screens.</p>
          <ul>
            {apps.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => {
                  setOpen(a.id);
                  setShot(0);
                }} style={{ ['--accent' as string]: a.accent }}>
                  {a.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="ph-icon" src={a.icon} alt="" />
                  ) : (
                    <span className="ph-icon">{a.name.slice(0, 1)}</span>
                  )}
                  <span className="ph-app">
                    <b>{a.name}</b>
                    <span>{a.id === 'tobiya' ? 'Android app store' : a.kind}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </PhonePage>
      ) : (
        <PhonePage key={p.id} className="ph-app-view">
          <button type="button" className="ph-back" onClick={() => setOpen(null)}>
            All apps
          </button>
          {(() => {
            const screens = p.phones ?? (p.shotM ? [p.shotM] : []);
            const src = screens[shot % Math.max(1, screens.length)];
            return (
              <div className="ph-shots">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {src && <img src={src} alt={`${p.name}, screen ${(shot % screens.length) + 1} of ${screens.length}`} />}
                {screens.length > 1 && (
                  <div className="ph-dots">
                    {screens.map((s2, i) => (
                      <button key={s2} type="button" aria-label={`Screen ${i + 1}`} aria-current={i === shot % screens.length} onClick={() => setShot(i)} />
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
          <h3>{p.name}</h3>
          <p>{p.summary}</p>
          <p className="ph-links">
            {p.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            ))}
          </p>
        </PhonePage>
      )}
      {!inPanel && (
        <button type="button" className="ph-home-bar" onClick={() => room.go('overview')} aria-label="Put the phone down" />
      )}
    </div>
  );
}
