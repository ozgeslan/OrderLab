/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: [],
    unoptimized: false,
  },
  // Vercel için optimizasyonlar
  experimental: {
    serverActions: true,
  },
  // Build optimizasyonları
  swcMinify: true,
  compress: true,
  // Vercel için
  output: 'standalone',
}

module.exports = nextConfig
