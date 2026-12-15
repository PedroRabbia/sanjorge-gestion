import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Ingresar" };

export default async function LoginPage() {
  if (await usuarioActual()) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-800 to-brand-600 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-2xl font-black text-white">SJ</div>
          <h1 className="text-xl font-bold">Distribuidora San Jorge</h1>
          <p className="text-sm text-slate-500">Sistema de gestión interna</p>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-xs text-slate-400">Cada empleado ingresa con su propio usuario. Si olvidaste tu contraseña, pedile al administrador que la restablezca.</p>
      </div>
    </main>
  );
}
