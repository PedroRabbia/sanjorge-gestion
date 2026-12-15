import { fechaHora } from "@/lib/format";

export function Historial({ items }: { items: { id: number; accion: string; createdAt: Date; usuario: { nombre: string } | null }[] }) {
  return (
    <div className="card">
      <h2 className="mb-3 font-semibold">Historial</h2>
      <ol className="space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
        {items.map((h) => <li key={h.id}><span className="text-xs text-slate-500">{fechaHora(h.createdAt)}</span><br />{h.accion.replaceAll("_", " ").toLowerCase()} · <b>{h.usuario?.nombre ?? "Sistema"}</b></li>)}
      </ol>
    </div>
  );
}
