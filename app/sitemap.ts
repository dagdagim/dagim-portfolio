import type { MetadataRoute } from 'next';

// The portfolio is one page; the 3D room and the quick version share the same address.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: 'https://dagimbekelebunera.vercel.app/' }];
}
