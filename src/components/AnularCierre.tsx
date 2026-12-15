"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { anularCierreAction } from "@/app/actions/reparto";
import { Aviso } from "./ui";

export function AnularCierre({ id, version }: { id: number; version: number }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!abierto) return <button className="btn-secondary border-red-300 text-red-700" onClick={() => setAbierto(true)}>Anular cierre</button>;
  return (
    <div className="w-full space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 sm:w-96">
      <label className="block text-sm text-red-900" htmlFor="motivo-anular">Motivo de la anulación (queda en el historial)</label>
      <textarea id="motivo-anular" className="input" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} />
      <div className="flex gap-2">
        <button className="btn-danger" disabled={pending || !motivo.trim()} onClick={() => start(async () => { const r = await anularCierreAction(id, version, motivo); if (r.ok) { setAbierto(false); router.refresh(); } else setError(r.error); })}>Confirmar anulación</button>
        <button className="btn-secondary" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}
