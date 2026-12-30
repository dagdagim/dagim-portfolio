// Everything a visitor reads, in one place. Both the quick page and the 3D room render from this file.

export const profile = {
  name: 'Dagim Bekele',
  nameAm: 'ዳግም በቀለ',
  role: 'Software engineer',
  pitch:
    'I build Flutter apps and Node.js / Next.js web platforms for businesses in Ethiopia and beyond: auctions, savings groups, hotel and hospital systems, pharmacies and stores, with Chapa and Telebirr payments, admin consoles, and Amharic and English side by side.',
  location: 'Addis Ababa, Ethiopia',
  email: 'bekeledagim3@gmail.com',
  site: 'https://dagimbekelebunera.vercel.app',
  cv: { href: '/Dagim_Bekele_CV_2026.pdf', file: 'Dagim_Bekele_CV_2026.pdf', size: '79 KB' },
  links: [
    { label: 'GitHub', handle: 'dagdagim', href: 'https://github.com/dagdagim' },
    { label: 'GitHub (ML work)', handle: 'dagimbe', href: 'https://github.com/dagimbe' },
    { label: 'LinkedIn', handle: 'dagim-bekele', href: 'https://www.linkedin.com/in/dagim-bekele-7a3b6529b/' },
    { label: 'Upwork', handle: 'dagim', href: 'https://upwork.com/freelancers/dagim' },
    { label: 'Dagi Apps', handle: 'TobiyaStudio', href: 'https://dagiapps.pro.et' },
  ],
  facts: [
    { term: 'Based in', detail: 'Addis Ababa, Ethiopia' },
    { term: 'Degree', detail: 'BSc Software Engineering, ASTU, 2025' },
    { term: 'Languages', detail: 'Amharic (native), English (professional)' },
    { term: 'Availability', detail: 'Available now' },
  ],
};

export type SkillId =
  | 'flutter' | 'dart' | 'riverpod' | 'tflite'
  | 'react' | 'nextjs' | 'typescript' | 'vite' | 'tailwind'
  | 'node' | 'express' | 'nestjs' | 'fastapi' | 'jwt'
  | 'postgres' | 'mongodb' | 'prisma' | 'drizzle' | 'redis'
  | 'chapa' | 'telebirr' | 'stripe' | 'i18n'
  | 'python' | 'pytorch' | 'tensorflow' | 'opencv' | 'rag' | 'openai'
  | 'docker' | 'vercel' | 'actions' | 'git'
  | 'supabase' | 'firebase' | 'telegram' | 'sklearn';

export type SkillGroup = {
  id: string;
  title: string;
  note: string;
  color: string; // used for the books on the 3D shelf
  skills: { id: SkillId; label: string }[];
};

export const skillGroups: SkillGroup[] = [
  {
    id: 'mobile', title: 'Mobile', color: '#2F5BEA',
    note: 'Cross-platform apps for Android, iOS, web and desktop from one Flutter codebase.',
    skills: [
      { id: 'flutter', label: 'Flutter' }, { id: 'dart', label: 'Dart' },
      { id: 'riverpod', label: 'Riverpod & GoRouter' }, { id: 'firebase', label: 'Firebase' },
      { id: 'telegram', label: 'Telegram bots & Mini Apps' }, { id: 'tflite', label: 'TensorFlow Lite' },
    ],
  },
  {
    id: 'web', title: 'Web', color: '#12915A',
    note: 'Storefronts, dashboards and admin consoles that load fast and read well on phones.',
    skills: [
      { id: 'react', label: 'React' }, { id: 'nextjs', label: 'Next.js' },
      { id: 'typescript', label: 'TypeScript' }, { id: 'vite', label: 'Vite' }, { id: 'tailwind', label: 'Tailwind CSS' },
    ],
  },
  {
    id: 'backend', title: 'Backend', color: '#E0412F',
    note: 'REST APIs, schedulers and role-based access, from the first endpoint to deployment.',
    skills: [
      { id: 'node', label: 'Node.js' }, { id: 'express', label: 'Express' }, { id: 'nestjs', label: 'NestJS' },
      { id: 'fastapi', label: 'FastAPI' }, { id: 'jwt', label: 'JWT & OTP auth' },
    ],
  },
  {
    id: 'data', title: 'Data', color: '#7A4CF0',
    note: 'Relational schemas with real constraints, and documents where they fit better.',
    skills: [
      { id: 'postgres', label: 'PostgreSQL' }, { id: 'mongodb', label: 'MongoDB' },
      { id: 'supabase', label: 'Supabase' }, { id: 'prisma', label: 'Prisma' }, { id: 'drizzle', label: 'Drizzle ORM' }, { id: 'redis', label: 'Redis' },
    ],
  },
  {
    id: 'local', title: 'Payments & language', color: '#A86A00',
    note: 'The parts that make an app work in Ethiopia: local payment rails and Amharic.',
    skills: [
      { id: 'chapa', label: 'Chapa' }, { id: 'telebirr', label: 'Telebirr & CBE Birr' },
      { id: 'stripe', label: 'Stripe' }, { id: 'i18n', label: 'Amharic / English UI' },
    ],
  },
  {
    id: 'ai', title: 'AI & ML', color: '#0B8696',
    note: 'Computer vision and retrieval systems, trained and served by me.',
    skills: [
      { id: 'python', label: 'Python' }, { id: 'pytorch', label: 'PyTorch' }, { id: 'tensorflow', label: 'TensorFlow' },
      { id: 'opencv', label: 'OpenCV' }, { id: 'sklearn', label: 'Scikit-learn' }, { id: 'rag', label: 'RAG (Chroma)' }, { id: 'openai', label: 'OpenAI tool calling' },
    ],
  },
  {
    id: 'ship', title: 'Shipping', color: '#D23F7A',
    note: 'Getting it live and keeping it there.',
    skills: [
      { id: 'git', label: 'Git & GitHub' }, { id: 'docker', label: 'Docker' },
      { id: 'vercel', label: 'Vercel' }, { id: 'actions', label: 'GitHub Actions' },
    ],
  },
];

export const skillLabel = (id: SkillId) =>
  skillGroups.flatMap((g) => g.skills).find((s) => s.id === id)?.label ?? id;

export type ProjectLink = { label: string; href: string };

export type Project = {
  id: string;
  name: string;
  nameAm?: string;
  kind: string;
  year: string;
  summary: string;
  built: string[];
  skills: SkillId[];
  links: ProjectLink[]; // live sites, store pages and public code only
  platforms: string[];
  group: 'featured' | 'app' | 'earlier';
  status?: string; // e.g. still in development
  shot?: string; // desktop screenshot
  shotM?: string; // phone screenshot
  phones?: string[]; // app screenshots, for apps without a web version
  cover?: string; // store banner, used on the small cards
  icon?: string;
  mobile?: boolean; // has a Flutter app
  accent: string;
  dark?: boolean; // accent is light, so text on it should be dark
};

const store = (slug: string): ProjectLink => ({ label: 'Get it on Dagi Apps', href: `https://dagiapps.pro.et/product/${slug}` });

export const projects: Project[] = [
  {
    id: 'tobiya',
    name: 'TobiyaStudio',
    kind: 'App store & publishing console',
    year: '2026',
    summary:
      'Dagi Apps, my own app store and live portfolio. Developers publish Android apps, games and web apps; visitors install them on their phone or open them in the browser.',
    built: [
      'Storefront with Android, web-app and game catalogues, collections and search',
      'Developer console for uploading builds, listings and screenshots',
      'Google sign-in and email OTP verification',
    ],
    skills: ['react', 'vite', 'node', 'express', 'mongodb', 'jwt', 'vercel'],
    links: [
      { label: 'Visit dagiapps.pro.et', href: 'https://dagiapps.pro.et' },
      { label: 'Code', href: 'https://github.com/dagdagim/Publish' },
    ],
    platforms: ['Web'],
    group: 'featured',
    shot: '/img/work/tobiya.webp', shotM: '/img/work/tobiya-m.webp', icon: '/img/icons/tobiya.svg',
    accent: '#0F8A5F',
  },
  {
    id: 'geezbid',
    name: 'Geez Bid',
    kind: 'Lowest-unique-bid auctions',
    year: '2026',
    summary:
      'Buy a 50 ETB ticket and place one sealed bid; the lowest amount nobody else picked wins the lot, from phones to cars. Started life as Nati Lotto.',
    built: [
      'On four platforms: a Flutter app, a web version, a Telegram bot and a Telegram Mini App',
      'NestJS API with a settlement scheduler, on PostgreSQL (Supabase) with Drizzle',
      'Next.js admin panel for lots, tickets and payouts; push notifications with Firebase',
    ],
    skills: ['flutter', 'dart', 'riverpod', 'nestjs', 'node', 'postgres', 'supabase', 'drizzle', 'nextjs', 'firebase', 'telegram', 'vercel'],
    links: [
      { label: 'Open the app', href: 'https://nati-lotto.vercel.app' },
      { label: 'Admin console', href: 'https://nati-lotto-admin.vercel.app' },
      store('nati-lotto-lowest-unique-bid'),
      { label: 'Code', href: 'https://github.com/dagdagim/Lotto' },
    ],
    platforms: ['Android', 'Web', 'Telegram'],
    group: 'featured',
    shot: '/img/work/geezbid.webp', shotM: '/img/work/geezbid-m.webp',
    phones: ['/img/work/geezbid-p1.webp', '/img/work/geezbid-p2.webp', '/img/work/geezbid-p3.webp'],
    cover: '/img/work/geezbid-cover.webp', icon: '/img/icons/geezbid.webp', mobile: true,
    accent: '#D9412E',
  },
  {
    id: 'ekub',
    name: 'Digital Ekub',
    nameAm: 'እቁብ',
    kind: 'Digital equb savings platform',
    year: '2026',
    status: 'In development',
    summary:
      'An ekub is a savings circle: everyone pays in each round and one member takes the pot. Digital Ekub keeps the book: who paid, who confirmed it, and whose turn is next.',
    built: [
      'Flutter member app and a Next.js web app, deployed on Vercel with PostgreSQL',
      'Manual payment flow: members submit transfer details and admins approve each payment',
      'Staff roles with KYC approval, and push notifications through Firebase',
    ],
    skills: ['flutter', 'dart', 'riverpod', 'nextjs', 'typescript', 'nestjs', 'postgres', 'prisma', 'firebase', 'vercel'],
    links: [
      { label: 'Open the web app', href: 'https://digital-ekub-web.vercel.app' },
      { label: 'Code', href: 'https://github.com/dagdagim/digital-ekub' },
    ],
    platforms: ['Android', 'Web'],
    group: 'featured',
    shot: '/img/work/ekub.webp', shotM: '/img/work/ekub-p1.webp',
    phones: ['/img/work/ekub-p1.webp', '/img/work/ekub-p2.webp', '/img/work/ekub-p3.webp'],
    icon: '/img/icons/ekub.webp', mobile: true,
    accent: '#7A4CF0',
  },
  {
    id: 'grandview',
    name: 'Grand View Hotel',
    kind: 'Hotel management system',
    year: '2026',
    summary:
      'A hotel PMS and guest portal: live reservations, a front-desk tape chart, housekeeping, room dining from a QR card in the room, and Chapa and Telebirr payments.',
    built: [
      'Front desk with a live tape chart, walk-ins, room assignment and stay extensions',
      'In-room guest portal for room service, housekeeping requests and the live folio',
      'Occupancy, ADR and RevPAR reports with an audit trail',
    ],
    skills: ['react', 'typescript', 'node', 'express', 'mongodb', 'chapa', 'telebirr', 'jwt', 'tailwind'],
    links: [
      { label: 'Visit the hotel site', href: 'https://grand-view-hotel.onrender.com' },
      { label: 'On Dagi Apps', href: 'https://dagiapps.pro.et/product/grand-view-hotel-pms' },
      { label: 'Code', href: 'https://github.com/dagdagim/GRAND-VIEW-HOTEL' },
    ],
    platforms: ['Web'],
    group: 'featured',
    shot: '/img/work/grandview.webp', shotM: '/img/work/grandview-m.webp',
    cover: '/img/work/grandview-cover.webp', icon: '/img/icons/grandview.webp',
    accent: '#0E8C8C',
  },
  {
    id: 'geezbet',
    name: 'Geez Bet',
    kind: 'Virtual racing & Keno',
    year: '2026',
    summary:
      'GreyHouse: virtual greyhound races every few minutes and Keno, with live racecards, win, place, quinella and exacta odds, a countdown to the off and results.',
    built: [
      'Animated race view with sprites and sound',
      'Racecards and odds grids that update between races',
      'Shop accounts for selling tickets',
    ],
    skills: ['typescript', 'python', 'vercel'],
    links: [
      { label: 'Play the demo', href: 'https://geez-bet.vercel.app' },
      { label: 'Code', href: 'https://github.com/dagdagim/geez-bet' },
    ],
    platforms: ['Web'],
    group: 'featured',
    shot: '/img/work/geezbet.webp', shotM: '/img/work/geezbet-m.webp',
    accent: '#FFC93C', dark: true,
  },
  {
    id: 'mekdi',
    name: 'Mekdi Decor',
    kind: 'Event & wedding decoration',
    year: '2026',
    summary:
      'For a decoration studio in Hawassa: an editorial website, an event planner that turns a guest count and palette into a quote, and the studio\u2019s own CRM.',
    built: [
      'Event planner wizard and itemised quotes, paid with Chapa, Telebirr or CBE Birr',
      'Admin CRM: leads, quotes, bookings, calendar and payments',
      'Flutter customer app and a PostgreSQL schema of 22 tables',
    ],
    skills: ['nextjs', 'typescript', 'tailwind', 'postgres', 'chapa', 'telebirr', 'flutter', 'riverpod'],
    links: [
      { label: 'Visit the site', href: 'https://mekdi-decor.vercel.app' },
      { label: 'On Dagi Apps', href: 'https://dagiapps.pro.et/product/mekdi-decor' },
      { label: 'Code', href: 'https://github.com/dagdagim/mekdi-decor' },
    ],
    platforms: ['Web', 'Android'],
    group: 'featured',
    shot: '/img/work/mekdi.webp', shotM: '/img/work/mekdi-m.webp',
    cover: '/img/work/mekdi-cover.webp', icon: '/img/icons/mekdi.webp', mobile: true,
    accent: '#8A1D3A',
  },

  /* ---- More apps, all published on dagiapps.pro.et ---- */
  {
    id: 'player',
    name: 'DagiPlayer',
    kind: 'Music & video player',
    year: '2026',
    summary:
      'A music and video player for Android: songs, albums, artists and videos from the phone, playlists, a five-band equaliser with bass boost, and lock-screen controls.',
    built: [
      'Background audio with lock-screen and notification controls',
      'Video library with thumbnails and resume where you left off',
      'Equaliser presets, bass boost and a local SQLite library',
    ],
    skills: ['flutter', 'dart', 'riverpod'],
    links: [store('dagiplayer'), { label: 'Code', href: 'https://github.com/dagdagim/dagiplayer' }],
    platforms: ['Android'],
    group: 'app',
    phones: ['/img/work/player-p1.webp', '/img/work/player-p2.webp', '/img/work/player-p3.webp'],
    cover: '/img/work/player-cover.webp', icon: '/img/icons/player.webp', mobile: true,
    accent: '#E8590C',
  },
  {
    id: 'pharmacy',
    name: 'DagiPharmacy',
    kind: 'Pharmacy inventory & sales',
    year: '2026',
    summary:
      'Stock and sales for pharmacies with more than one branch: batch and expiry tracking, a dispensary till with a barcode scanner, and daily revenue and profit reports.',
    built: [
      'Multi-branch stock with batch numbers and expiry alerts',
      'Dispensary point of sale with barcode and QR scanning',
      'Node.js and MongoDB API with live updates over Socket.IO',
    ],
    skills: ['flutter', 'dart', 'riverpod', 'node', 'express', 'mongodb', 'jwt'],
    links: [store('dagipharmacy'), { label: 'Code', href: 'https://github.com/dagdagim/dagipharmacy' }],
    platforms: ['Android'],
    group: 'app',
    phones: ['/img/work/pharmacy-p1.webp', '/img/work/pharmacy-p2.webp', '/img/work/pharmacy-p3.webp'],
    cover: '/img/work/pharmacy-cover.webp', icon: '/img/icons/pharmacy.webp', mobile: true,
    accent: '#12A08A',
  },
  {
    id: 'yabu',
    name: 'Yabu Supermarket',
    kind: 'Supermarket POS & inventory',
    year: '2026',
    summary:
      'Inventory, point of sale and branch management for a supermarket chain: scan to sell, low-stock alerts, daily reconciliation and profit per branch.',
    built: [
      'Point of sale with barcode and QR scanning',
      'Stock, unit prices, costs and margins across branches',
      'Admin and shopkeeper roles in one app',
    ],
    skills: ['flutter', 'dart'],
    links: [store('yabu-supermarkek'), { label: 'Code', href: 'https://github.com/dagdagim/yabusupermarket-' }],
    platforms: ['Android'],
    group: 'app',
    phones: ['/img/work/yabu-p1.webp', '/img/work/yabu-p2.webp', '/img/work/yabu-p3.webp'],
    cover: '/img/work/yabu-cover.webp', icon: '/img/icons/yabu.webp', mobile: true,
    accent: '#1F4FA8',
  },
  {
    id: 'finish',
    name: 'FINISH',
    kind: 'Micro-task & errands marketplace',
    year: '2026',
    summary:
      'Post an errand in under a minute, set a budget and a route on the map, and hire a verified tasker nearby in Addis Ababa, from deliveries to furniture assembly.',
    built: [
      'Task posting with categories, budgets and map routes',
      'Live task feed and chat over Socket.IO',
      'One account for both posting tasks and earning as a tasker',
    ],
    skills: ['flutter', 'dart', 'node', 'express', 'mongodb', 'jwt'],
    links: [store('finish-micro-task-market'), { label: 'Code', href: 'https://github.com/dagdagim/finish' }],
    platforms: ['Android'],
    group: 'app',
    phones: ['/img/work/finish-p1.webp', '/img/work/finish-p2.webp', '/img/work/finish-p3.webp'],
    cover: '/img/work/finish-cover.webp', icon: '/img/icons/finish.webp', mobile: true,
    accent: '#0E7A4A',
  },
  {
    id: 'medicare',
    name: 'MediCare HIMS',
    kind: 'Hospital information system',
    year: '2026',
    summary:
      'Runs a hospital day to day: reception and registration, nurse triage, a doctor workstation with health records, pharmacy dispensing, laboratory and billing.',
    built: [
      'Patient registration, card fees and appointments at reception',
      'Triage with vital signs, then the doctor workstation and e-prescriptions',
      'Pharmacy, laboratory and radiology queues with billing per department',
    ],
    skills: [],
    links: [
      { label: 'Visit the site', href: 'https://madcare-1.onrender.com' },
      { label: 'On Dagi Apps', href: 'https://dagiapps.pro.et/product/medicare-hims' },
    ],
    platforms: ['Web'],
    group: 'app',
    shot: '/img/work/medicare.webp', shotM: '/img/work/medicare-m.webp',
    cover: '/img/work/medicare-cover.webp', icon: '/img/icons/medicare.webp',
    accent: '#0F766E',
  },
  {
    id: 'dagibingo',
    name: 'DagiBingo',
    kind: 'Real-time bingo & arcade',
    year: '2026',
    summary:
      'Multiplayer 75-ball bingo with server-checked draws and spoken number calls, plus arcade games, paid in birr through Chapa and Telebirr.',
    built: [
      'Live rooms over Socket.IO, with the draw validated on the server',
      'Number calling with the Web Speech API',
      'Wallet with Chapa and Telebirr cash-in and cash-out',
    ],
    skills: ['react', 'typescript', 'node', 'chapa', 'telebirr'],
    links: [
      { label: 'Play it', href: 'https://dagibingo-web.onrender.com' },
      { label: 'Code', href: 'https://github.com/dagdagim/dagibingo' },
    ],
    platforms: ['Web'],
    group: 'app',
    shot: '/img/work/dagibingo.webp', shotM: '/img/work/dagibingo-m.webp',
    cover: '/img/work/dagibingo-cover.webp', icon: '/img/icons/dagibingo.webp',
    accent: '#5B3BD6',
  },

  /* ---- Earlier, still live ---- */
  {
    id: 'ethioecommerce',
    name: 'EthioEcommerce',
    kind: 'Online store',
    year: '2024',
    summary: 'Catalogue, cart, checkout and orders on a JWT-secured Express API.',
    built: ['Product catalogue and cart', 'Orders with JWT-secured routes', 'MongoDB data layer'],
    skills: ['react', 'node', 'express', 'mongodb', 'jwt'],
    links: [{ label: 'Visit the site', href: 'https://ethio-ecommerce-12.onrender.com' }],
    platforms: ['Web'],
    group: 'earlier',
    shot: '/img/work/ethioecommerce.webp',
    accent: '#B4531B',
  },
  {
    id: 'pcb',
    name: 'PCB 3D viewer',
    kind: 'Circuit board viewer',
    year: '2026',
    summary: 'Inspect and edit a printed circuit board in 3D in the browser: hover a pad to see its details, move parts, and import or export the board as JSON.',
    built: ['Instanced rendering and custom shaders in Three.js', 'Layer management and a live performance panel', 'Hosted on GitHub Pages'],
    skills: ['react'],
    links: [
      { label: 'Open the viewer', href: 'https://dagdagim.github.io/pcb-3d-viewer/' },
      { label: 'Code', href: 'https://github.com/dagdagim/pcb-3d-viewer' },
    ],
    platforms: ['Web'],
    group: 'earlier',
    shot: '/img/work/pcb.webp',
    accent: '#1E5A3C',
  },
];

export const featured = projects.filter((p) => p.group === 'featured');
export const moreWork = projects.filter((p) => p.group !== 'featured');

export const timeline = [
  { when: '2021', what: 'Started a BSc in Software Engineering at Adama Science and Technology University.' },
  { when: '2024', what: 'Backend developer intern on the Adama Smart City rental system: role-based API, JWT auth and Chapa payments.' },
  { when: '2025', what: 'Graduated. Final-year project: FoodLens AI, on-device food recognition in Flutter.' },
  { when: '2026', what: 'Launched TobiyaStudio, my own app store, and shipped Geez Bid, Digital Ekub, Grand View Hotel, Mekdi Decor and a shelf of Android apps.' },
];
