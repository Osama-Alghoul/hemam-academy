/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    // تحضير attachments (up to 16MB per file) are uploaded through Server
    // Actions, whose default 1MB cap threw and showed the error page. Keep
    // in sync with MAX_UPLOAD_TOTAL_BYTES in lib/safe-action.ts (plus room
    // for multipart overhead).
    serverActions: {
      bodySizeLimit: "50mb",
    },
    // proxy.ts runs on every request, Server Action POSTs included; a body
    // over this limit would reach the action truncated.
    proxyClientMaxBodySize: "50mb",
  },
}

export default nextConfig
