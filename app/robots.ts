import type { MetadataRoute } from "next";
import { ROTAS_PRIVADAS, SITE_URL } from "@/src/lib/site";

// Crawlers de IA generativa (GEO): liberados nas páginas públicas para que o iTeach
// possa ser citado em respostas do ChatGPT, Claude, Perplexity, Gemini etc.
const CRAWLERS_DE_IA = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ROTAS_PRIVADAS },
      { userAgent: CRAWLERS_DE_IA, allow: ["/", "/llms.txt"], disallow: ROTAS_PRIVADAS },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
