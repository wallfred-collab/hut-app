/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow server-side packages that should not be bundled
  experimental: {
    serverComponentsExternalPackages: ['tough-cookie', 'axios-cookiejar-support'],
  },
};

export default nextConfig;
