import type { Metadata, Viewport } from 'next';
import { Archivo, Noto_Sans_Ethiopic } from 'next/font/google';
import './globals.css';

const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

const ethiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],
  weight: ['400', '700'],
  variable: '--font-ethiopic',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://dagimbekelebunera.vercel.app'),
  title: 'Dagim Bekele · Software engineer, Flutter and Next.js',
  description:
    'Dagim Bekele builds Flutter apps and Node.js / Next.js platforms in Addis Ababa: Geez Bid, TobiyaStudio, Digital Ekub, Mekdi Decor and more. Walk through his 3D desk or read the quick version.',
  verification: { google: 'VyAwVU_by4T3ProyKuOxslxHYwNy31K1v5hZ_AVVkQY' },
  icons: { icon: '/img/me/portrait.webp', apple: '/img/me/portrait.webp' },
  openGraph: {
    title: 'Dagim Bekele · Software engineer',
    description: 'Flutter apps and Node.js / Next.js platforms, built in Addis Ababa.',
    images: ['/img/me/portrait.webp'],
    type: 'website',
  },
};

export const viewport: Viewport = { themeColor: '#2346E0' };

// Runs before first paint: chooses the 3D room for capable desktops on good connections,
// the quick page for everyone else. ?view=room or ?view=quick overrides, and the visitor's last choice is remembered.
const boot = `(function(){try{
var d=document.documentElement,q=new URLSearchParams(location.search).get('view'),p=null;
try{p=localStorage.getItem('dagi-view')}catch(e){}
var c=navigator.connection||{},slow=c.saveData||/(^|-)2g|3g/.test(c.effectiveType||'');
var gl=false;try{var cv=document.createElement('canvas');gl=!!(cv.getContext('webgl2')||cv.getContext('webgl'))}catch(e){}
var big=matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
var room=gl&&(q==='room'||(q!=='quick'&&p!=='quick'&&big&&!slow));
if(room)d.setAttribute('data-room','boot');
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${ethiopic.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
