import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Barreira central e otimista: sem cookie de sessão, áreas logadas vão para /login.
// A validação real (assinatura, expiração, perfil) continua em cada página via exigirSessao().
const NOME_COOKIE = "hackbrasil_session";

export function proxy(request: NextRequest) {
  if (!request.cookies.has(NOME_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/avaliacoes/:path*",
    "/banco-de-questoes/:path*",
    "/lixeira/:path*",
    "/configuracoes/:path*",
  ],
};
