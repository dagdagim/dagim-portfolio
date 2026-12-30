# Dagim Bekele: portfolio

Two versions of one site, built with Next.js 16, React 19 and three.js (React Three Fiber):

- **The 3D room.** A desk scene you click through. The monitor opens DagiOS with every project, the phone shows the Flutter apps, the books on the shelf are skill groups, the printer prints the CV, the coffee ceremony is the About section and the letters are Contact. Capable desktops open it automatically.
- **The quick version.** A fast, plain page for phones, slow connections and anyone in a hurry. It loads no 3D code.

Visitors can switch either way, and the site remembers their choice. `?view=room` or `?view=quick` forces one.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Where things live

| What | File |
| --- | --- |
| All text: projects, skills, timeline, links | `app/data/content.ts` |
| The CV people download | `public/Dagim_Bekele_CV.pdf` (preview image: `public/img/me/cv-page.webp`) |
| Project screenshots | `public/img/work/` |
| Quick version | `app/page.tsx`, `app/components/quick/`, `app/globals.css` |
| 3D room | `app/components/room/` (objects in `scene/`, positions and camera views in `positions.ts`) |

To add a project, add an entry to `projects` in `content.ts`. It appears on the quick page and in DagiOS. A project with `mobile: true` also shows on the phone.

The `flutter_app/` folder is the earlier Flutter web version of the portfolio, deployed to GitHub Pages by `.github/workflows/flutter-web-pages.yml`. This redesign doesn't touch it.
