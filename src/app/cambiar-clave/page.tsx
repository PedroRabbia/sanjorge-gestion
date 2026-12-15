import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/session";
import { logoutAction } from "../actions/auth";
import { CambiarClaveForm } from "./Form";

export const metadata = { title: "Cambiar contraseña" };

export default async function Page() {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm">
        <h1 className="mb-1 text-lg font-bold">Cambiar contraseña</h1>
        <p className="mb-4 text-sm text-slate-500">
          {u.debeCambiarClave ? `Hola ${u.nombre}. Por seguridad, elegí una contraseña personal antes de continuar.` : `Usuario: ${u.username}`}
        </p>
        <CambiarClaveForm />
        <div className="mt-4 flex justify-between text-sm">
          {!u.debeCambiarClave ? <Link href="/" className="text-brand-600 hover:underline">Volver</Link> : <span />}
          <form action={logoutAction}><button className="text-slate-500 hover:underline">Cerrar sesión</button></form>
        </div>
      </div>
    </main>
  );
}
