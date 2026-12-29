/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Allow external CDN cover images without domain allow-listing issues.
    unoptimized: true,
  },
};

export default nextConfig;
