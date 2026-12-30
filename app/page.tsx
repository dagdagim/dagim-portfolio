import Image from 'next/image';
import { profile, timeline } from './data/content';
import Showcase from './components/quick/Showcase';
import CopyEmail from './components/quick/CopyEmail';
import RoomButton from './components/quick/RoomButton';
import RoomLauncher from './components/room/RoomLauncher';
import Stickers from './components/quick/Stickers';
import Tilet from './components/quick/Tilet';

export default function Page() {
  return (
    <>
      <RoomLauncher />
      <div className="quick" id="top">
        <a className="skip" href="#work">
          Skip to projects
        </a>

        <header className="qbar">
          <a className="qmark" href="#top" aria-label="Dagim Bekele, back to top">
            <Image src="/img/me/portrait.webp" alt="" width={40} height={40} className="qmark-face" />
            <span>Dagim Bekele</span>
          </a>
          <nav aria-label="Sections" className="qnav">
            <a href="#work">Work</a>
            <a href="#skills">Skills</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </nav>
          <RoomButton className="qbtn qbtn-line qbar-room" />
          <a className="qbtn qbtn-sun" href={profile.cv.href} download={profile.cv.file}>
            Download CV
          </a>
        </header>

        <section className="qhero" aria-labelledby="hero-name">
          <div className="qhero-inner">
            <div className="qhero-text">
              <p className="qhero-hello">
                <span lang="am">ሰላም</span>, I&rsquo;m
              </p>
              <h1 id="hero-name" className="qhero-name">
                Dagim
                <br />
                Bekele
              </h1>
              <p className="qhero-role">
                I build Flutter apps and Node.js / Next.js platforms in Addis Ababa.
              </p>
              <p className="qhero-pitch">
                Auctions, savings groups, hotel and hospital systems, pharmacies and stores, with Chapa and Telebirr
                payments, admin consoles, and Amharic and English side by side.
              </p>
              <div className="qhero-ctas">
                <a className="qbtn qbtn-sun qbtn-big" href={profile.cv.href} download={profile.cv.file}>
                  Download my CV
                  <small>PDF, {profile.cv.size}</small>
                </a>
                <a className="qbtn qbtn-white qbtn-big" href="#work">
                  See what I&rsquo;ve built
                </a>
              </div>
              <RoomButton className="qroom" variant="card" />
            </div>
            <Stickers />
          </div>
          <dl className="qfacts">
            {profile.facts.map((f) => (
              <div key={f.term}>
                <dt>{f.term}</dt>
                <dd>{f.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Tilet />

        <main>
          <Showcase />

          <section className="qabout" id="about" aria-labelledby="about-h">
            <div className="qabout-me">
              <Image src="/img/me/portrait.webp" alt="Cartoon portrait of Dagim, smiling, in glasses" width={640} height={640} sizes="220px" />
            </div>
            <div className="qabout-copy">
              <h2 id="about-h" className="qh2">
                About me
              </h2>
              <p>
                I studied software engineering at Adama Science and Technology University and graduated in 2025. Since then
                I&rsquo;ve been shipping products end to end, usually alone: the Flutter app, the API behind it, the admin
                console the business runs on, and the payment flow in the middle.
              </p>
              <p>
                Most of what I build is for Ethiopia, so it has to work with Telebirr, CBE Birr and Chapa, read well in
                Amharic and English, and stay fast on a mid-range phone. The same habits carry to Stripe, English-only
                products and clients anywhere.
              </p>
            </div>
            <ol className="qtimeline">
              {timeline.map((t) => (
                <li key={t.when}>
                  <span className="qtimeline-when">{t.when}</span>
                  <span>{t.what}</span>
                </li>
              ))}
            </ol>
          </section>
        </main>

        <section className="qcontact" id="contact" aria-labelledby="contact-h">
          <div className="qcontact-inner">
            <h2 id="contact-h" className="qcontact-h">
              Have something to build?
            </h2>
            <p className="qcontact-lead">
              Tell me what it should do and who will use it. I work on Addis Ababa time, UTC+3.
            </p>
            <CopyEmail email={profile.email} />
            <ul className="qcontact-links">
              {profile.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer">
                    {l.label} <span>@{l.handle}</span>
                  </a>
                </li>
              ))}
              <li>
                <a href={profile.cv.href} download={profile.cv.file}>
                  CV <span>PDF, {profile.cv.size}</span>
                </a>
              </li>
            </ul>
          </div>
          <footer className="qfoot">
            <p>&copy; {new Date().getFullYear()} Dagim Bekele. Built with Next.js and three.js.</p>
            <RoomButton className="qfoot-room" />
          </footer>
        </section>
      </div>
    </>
  );
}
