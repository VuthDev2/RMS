/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a verification build run beside the dev server without sharing `.next`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  devIndicators: false,
  images: {
    // AVIF first: roughly half the bytes of the source PNG at equal quality.
    formats: ['image/avif', 'image/webp'],
  },
  async redirects() {
    return [
      // The dashboard used to live under /dashboard/normal; keep old links alive.
      {
        source: '/dashboard/normal',
        destination: '/dashboard',
        permanent: false,
      },
      {
        source: '/dashboard/normal/:path*',
        destination: '/dashboard/:path*',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
