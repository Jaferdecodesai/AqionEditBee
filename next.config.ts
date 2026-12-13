import type { NextConfig } from "next"
const API = process.env.AQIONVIDEOBEEAI_API_URL || "http://127.0.0.1:8000"
const nextConfig: NextConfig = {
  async rewrites() { return [{ source: "/api/:path*", destination: `${API}/api/:path*` }] },
  experimental: { proxyClientMaxBodySize: "2gb" } as never,
}
export default nextConfig
