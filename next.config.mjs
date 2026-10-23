/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    // The default 1MB cap is too small for the other uploads still sent
    // through Server Actions (announcement images, curriculum files, Excel
    // imports). On Vercel the platform's 4.5MB request cap applies first,
    // which is why تحضير files go straight to the API instead
    // (lib/direct-upload.ts).
    serverActions: {
      bodySizeLimit: "50mb",
    },
    // proxy.ts runs on every request, Server Action POSTs included; a body
    // over this limit would reach the action truncated.
    proxyClientMaxBodySize: "50mb",
  },
}

export default nextConfig
