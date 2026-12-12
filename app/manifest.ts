import type { MetadataRoute } from "next";
import { SITE_DESCRICAO, SITE_NOME, SITE_TITULO } from "@/src/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_TITULO,
    short_name: SITE_NOME,
    description: SITE_DESCRICAO,
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#F6FBFF",
    theme_color: "#1D63ED",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
