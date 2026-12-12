import type { NextConfig } from "next";
import { ROTAS_PRIVADAS } from "./src/lib/site";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  allowedDevOrigins: ["192.168.*.*", "*.app.github.dev"],
  experimental: {
    serverActions: {
      // Codespaces: o proxy reescreve o Origin para localhost:3000
      allowedOrigins: ["localhost:3000", "*.app.github.dev"],
    },
  },
  // Páginas que exigem login não devem aparecer em buscadores nem em respostas de IA.
  async headers() {
    return [
      {
        // Cabeçalhos de segurança em todas as respostas.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      ...ROTAS_PRIVADAS.map((rota) => ({
      source: `${rota}/:path*`,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;