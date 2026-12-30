'use client';
import Image from 'next/image';
import { useMemo, useState, type PointerEvent } from 'react';
import { featured, moreWork, projects, skillGroups, skillLabel, type Project, type SkillId } from '../../data/content';

const QUICK_FILTERS: SkillId[] = ['flutter', 'nextjs', 'react', 'node', 'nestjs', 'postgres', 'mongodb', 'firebase', 'chapa', 'telebirr'];
const FIRST_CARDS = 4;

const usedIn = (id: SkillId) => projects.filter((p) => p.skills.includes(id));

function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 7}deg`);
  el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -6}deg`);
}
function untilt(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty('--ry', '0deg');
  e.currentTarget.style.setProperty('--rx', '0deg');
}

/** Three phone screenshots fanned out, for apps that live on Android. */
export function PhoneFan({ project, sizes = '160px' }: { project: Project; sizes?: string }) {
  const shots = project.phones ?? [];
  return (
    <div className="fan" style={{ ['--accent' as string]: project.accent }}>
      {shots.slice(0, 3).map((src, i) => (
        <figure key={src} className={`fan-phone fan-${i}`}>
          <Image src={src} alt={i === 1 ? `${project.name} app screens` : ''} width={420} height={880} sizes={sizes} />
        </figure>
      ))}
    </div>
  );
}

function Media({ project }: { project: Project }) {
  return (
    <div className="media" onPointerMove={tilt} onPointerLeave={untilt}>
      {project.shot ? (
        <div className="media-inner">
          <figure className="screen">
            <Image src={project.shot} alt={`${project.name} home screen`} width={1200} height={750} sizes="(min-width: 1024px) 56vw, 92vw" />
          </figure>
          {project.shotM && (
            <figure className="phone">
              <Image src={project.shotM} alt={`${project.name} on a phone`} width={420} height={880} sizes="140px" />
            </figure>
          )}
        </div>
      ) : (
        <div className="media-inner">
          <PhoneFan project={project} sizes="(min-width: 1024px) 18vw, 30vw" />
        </div>
      )}
    </div>
  );
}

function Links({ p, className }: { p: Project; className: string }) {
  return (
    <p className={className}>
      {p.links.map((l) => (
        <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="plink">
          {l.label}
        </a>
      ))}
    </p>
  );
}

function Card({ p }: { p: Project }) {
  return (
    <li className={`card${p.dark ? ' card-light' : ''}`} style={{ ['--accent' as string]: p.accent }}>
      <div className="card-media">
        {p.phones ? (
          <PhoneFan project={p} sizes="120px" />
        ) : (
          <Image src={p.shot!} alt={`${p.name} home screen`} width={1200} height={750} sizes="(min-width: 1024px) 380px, 92vw" />
        )}
      </div>
      <div className="card-copy">
        <div className="card-title">
          {p.icon && <Image src={p.icon} alt="" width={44} height={44} className="card-icon" />}
          <div>
            <h3>{p.name}</h3>
            <p className="card-kind">
              {p.kind}, {p.year}
            </p>
          </div>
        </div>
        <p className="card-platforms">
          {p.platforms.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </p>
        <p className="card-summary">{p.summary}</p>
        <Links p={p} className="card-links" />
      </div>
    </li>
  );
}

export default function Showcase() {
  const [filter, setFilter] = useState<SkillId | null>(null);
  const [all, setAll] = useState(false);
  const shown = useMemo(() => (filter ? featured.filter((p) => p.skills.includes(filter)) : featured), [filter]);
  const more = useMemo(() => (filter ? moreWork.filter((p) => p.skills.includes(filter)) : moreWork), [filter]);
  const cards = filter ? more : more.slice(0, FIRST_CARDS);
  const hidden = more.length - cards.length;

  const pick = (id: SkillId | null, jump = false) => {
    setFilter(id);
    if (jump) document.getElementById('work')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  // every project in one grid, in place of the big six and the short list of apps
  const seeAll = (on: boolean) => {
    setFilter(null);
    setAll(on);
    requestAnimationFrame(() => {
      const h = document.getElementById('work-h');
      h?.focus({ preventScroll: true });
      h?.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  };

  return (
    <>
      <section className="work" id="work" aria-labelledby="work-h">
        <div className="work-head">
          <h2 id="work-h" tabIndex={-1} className="qh2 qh2-big">
            {all ? (filter ? `Projects with ${skillLabel(filter)}` : `All ${projects.length} projects`) : <>Things I&rsquo;ve built</>}
          </h2>
          <p className="work-lead">
            Everything here is live: open it, install it or read the code.{' '}
            <button type="button" className="work-all" onClick={() => seeAll(!all)}>
              {all ? 'Back to the main projects' : `See all ${projects.length} projects`}
            </button>
          </p>
          <div className="filters" role="group" aria-label="Show projects that use">
            <button type="button" className="chip" aria-pressed={filter === null} onClick={() => pick(null)}>
              Everything
            </button>
            {QUICK_FILTERS.map((id) => (
              <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => pick(id)}>
                {skillLabel(id)}
              </button>
            ))}
          </div>
          <p className="filter-status" aria-live="polite">
            {filter
              ? `${shown.length + more.length} ${shown.length + more.length === 1 ? 'project uses' : 'projects use'} ${skillLabel(filter)}.`
              : `${projects.length} live projects, newest first.`}
          </p>
        </div>

        {all && (
          <ul className="cards cards-all">
            {[...shown, ...more].map((p) => (
              <Card key={p.id} p={p} />
            ))}
          </ul>
        )}
        {!all && <ol className="projects">
          {shown.map((p) => (
            <li key={p.id} className={`project${p.dark ? ' on-light' : ''}`} style={{ ['--accent' as string]: p.accent }}>
              <Media project={p} />
              <div className="project-copy">
                <p className="project-kind">
                  {p.kind}, {p.year}
                  {p.status && <span className="project-status">{p.status}</span>}
                </p>
                <h3 className="project-name">
                  {p.name}
                  {p.nameAm && (
                    <span lang="am" className="project-am">
                      {p.nameAm}
                    </span>
                  )}
                </h3>
                <p className="project-summary">{p.summary}</p>
                <ul className="project-built">
                  {p.built.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                <p className="project-stack">
                  {p.skills.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="stack-tag"
                      aria-pressed={filter === s}
                      onClick={() => pick(s, true)}
                      title={`Show projects that use ${skillLabel(s)}`}
                    >
                      {skillLabel(s)}
                    </button>
                  ))}
                </p>
                <Links p={p} className="project-links" />
              </div>
            </li>
          ))}
        </ol>}
      </section>

      {!all && more.length > 0 && (
        <section className="apps" id="apps" aria-labelledby="apps-h">
          <div className="apps-head">
            <h2 id="apps-h" className="qh2">
              More apps I&rsquo;ve shipped
            </h2>
            <p>
              Android apps and web platforms, most of them published on my own store,{' '}
              <a href="https://dagiapps.pro.et" target="_blank" rel="noreferrer">
                dagiapps.pro.et
              </a>
              .
            </p>
          </div>
          <ul className="cards">
            {cards.map((p) => (
              <Card key={p.id} p={p} />
            ))}
          </ul>
          {hidden > 0 && (
            <button type="button" className="qbtn qbtn-ink qbtn-big apps-more" onClick={() => seeAll(true)}>
              See all my work
              <small>{projects.length} projects</small>
            </button>
          )}
        </section>
      )}

      <section className="skills" id="skills" aria-labelledby="skills-h">
        <h2 id="skills-h" className="qh2 qh2-big">What I work with</h2>
        <p className="skills-lead">Pick any skill to see the projects where I used it.</p>
        <div className="skill-groups">
          {skillGroups.map((g) => (
            <div key={g.id} className="skill-group" style={{ ['--g' as string]: g.color }}>
              <h3>{g.title}</h3>
              <p>{g.note}</p>
              <ul>
                {g.skills.map((s) => {
                  const n = usedIn(s.id).length;
                  return (
                    <li key={s.id}>
                      {n > 0 ? (
                        <button type="button" className="skill" onClick={() => pick(s.id, true)}>
                          {s.label}
                          <span className="skill-n" aria-hidden="true">{n}</span>
                          <span className="sr">, used in {n} {n === 1 ? 'project' : 'projects'}</span>
                        </button>
                      ) : (
                        <span className="skill skill-static">{s.label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
