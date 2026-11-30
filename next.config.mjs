/** @type {import('next').NextConfig} */
const nextConfig = {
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
