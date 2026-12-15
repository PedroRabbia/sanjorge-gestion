import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-bold">No encontrado</h1>
      <p className="text-slate-500">El registro no existe o no tenés permiso para verlo.</p>
      <Link href="/" className="btn-primary">Ir al inicio</Link>
    </main>
  );
}
