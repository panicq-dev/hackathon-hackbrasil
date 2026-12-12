import { redirect } from "next/navigation";
import { entrarNaDemo } from "@/app/actions/demo";

// Link direto para a demo sem cadastro (/demo): entra como o professor de demonstração.

export async function GET(): Promise<never> {
  await entrarNaDemo();
  redirect("/login");
}
