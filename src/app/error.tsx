"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-bold">Ocurrió un error</h1>
      <p className="text-slate-500">Intentá de nuevo. Si el problema sigue, avisá al administrador.</p>
      <button onClick={reset} className="btn-primary">Reintentar</button>
    </main>
  );
}
