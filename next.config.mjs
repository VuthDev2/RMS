/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  images: {
    // AVIF first: roughly half the bytes of the source PNG at equal quality.
    formats: ['image/avif', 'image/webp'],
  },
}

export default nextConfig
