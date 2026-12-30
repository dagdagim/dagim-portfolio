import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { formats: ['image/avif', 'image/webp'] },
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
