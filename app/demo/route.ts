import { redirect } from "next/navigation";
import { entrarNaDemo } from "@/app/actions/demo";

// Link direto para a demo sem cadastro (/demo): entra como o professor de demonstração.
// Em caso de sucesso entrarNaDemo redireciona; se a demo estiver indisponível, cai na tela de login.

export async function GET(): Promise<never> {
  const formData = new FormData();
  formData.set("perfil", "professor");
  await entrarNaDemo({}, formData);
  redirect("/login");
}
