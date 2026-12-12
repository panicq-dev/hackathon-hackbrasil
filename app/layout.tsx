import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SITE_DESCRICAO, SITE_NOME, SITE_TITULO, SITE_URL } from "@/src/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? SITE_URL),
  title: { default: SITE_TITULO, template: `%s | ${SITE_NOME}` },
  description: SITE_DESCRICAO,
  applicationName: SITE_NOME,
  keywords: [
    "avaliação de matemática com IA",
    "diagnóstico de aprendizagem",
    "lacunas de aprendizagem",
    "BNCC matemática",
    "Saeb",
    "gerador de provas com IA",
    "plataforma para professores",
    "ensino fundamental",
    "avaliação diagnóstica",
  ],
  authors: [{ name: "Equipe iTeach" }],
  category: "education",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: SITE_URL,
    siteName: SITE_NOME,
    title: SITE_TITULO,
    description: SITE_DESCRICAO,
  },
  twitter: { card: "summary_large_image", title: SITE_TITULO, description: SITE_DESCRICAO },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
};

// Dados estruturados (schema.org): ajudam buscadores e IAs generativas a entender o produto.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NOME,
      description: SITE_DESCRICAO,
      inLanguage: "pt-BR",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NOME,
      url: SITE_URL,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      inLanguage: "pt-BR",
      description: SITE_DESCRICAO,
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL", description: "Plano grátis; planos pagos em definição" },
      audience: { "@type": "EducationalAudience", educationalRole: ["teacher", "student"] },
      featureList: [
        "Geração de avaliações de Matemática com IA alinhadas à BNCC",
        "Perguntas diagnósticas que investigam a causa de cada erro",
        "Mapa de lacunas de aprendizagem por turma, aluno e questão",
        "Banco de questões compartilhado entre professores",
        "Insights e recomendações de estudo por aluno",
      ],
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
