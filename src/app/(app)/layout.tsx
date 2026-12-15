import { Nav } from "@/components/Nav";
import { MENU } from "@/lib/menu";
import { NOMBRE_ROL } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { logoutAction } from "../actions/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario();
  return (
    <div className="min-h-screen">
      <Nav items={MENU[u.rol]} nombre={u.nombre} rol={NOMBRE_ROL[u.rol]} logout={logoutAction} />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
