import { createClient } from "@/lib/supabase/server";
import { Cabecalho } from "@/components/ui/pagina";
import { ContaConfig } from "@/components/config/conta-config";
import { GerenciarUsuarios, type Perfil } from "@/components/config/gerenciar-usuarios";

export default async function ConfigPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const email = user?.email ?? "";

  const { data: meuPerfil } = await supabase
    .from("profiles")
    .select("nome, role")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  const nomeInicial =
    meuPerfil?.nome ||
    (user?.user_metadata?.nome as string | undefined) ||
    email.split("@")[0] ||
    "";
  const admin = meuPerfil?.role === "admin";

  let usuarios: Perfil[] = [];
  if (admin) {
    const { data } = await supabase
      .from("profiles")
      .select("id, nome, email, role, status")
      .order("created_at", { ascending: true });
    usuarios = (data ?? []) as Perfil[];
  }

  const provedores = ((user?.app_metadata?.providers as string[] | undefined) ?? [
    (user?.app_metadata?.provider as string | undefined) ?? "email",
  ]).filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-8 sm:px-8 sm:py-10">
      <Cabecalho sobretitulo="Sistema" titulo="Configurações" descricao="Sua conta, sua senha e seus dados." />

      <ContaConfig userId={user?.id ?? ""} email={email} nomeInicial={nomeInicial} provedores={provedores} />

      {admin && <GerenciarUsuarios usuarios={usuarios} meuId={user?.id ?? ""} />}
    </div>
  );
}
