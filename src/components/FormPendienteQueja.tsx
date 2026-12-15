"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { crearPendienteAction, crearQuejaAction } from "@/app/actions/reparto";
import { type ClienteSel, SelectorCliente, SelectorZona } from "./SelectorCliente";
import { Aviso } from "./ui";

export function FormPendienteQueja({ tipo, zonas, responsable, hoy }: { tipo: "pendiente" | "queja"; zonas: { value: number; label: string }[]; responsable: string; hoy: string }) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const [zonaId, setZonaId] = useState<number | "">("");
  const [cliente, setCliente] = useState<ClienteSel | null>(null);
  const [desc, setDesc] = useState("");
  const [obs, setObs] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!zonaId || !cliente) return setError("Seleccioná zona y cliente.");
    if (!desc.trim()) return setError("Completá la descripción.");
    start(async () => {
      const r = tipo === "pendiente"
        ? await crearPendienteAction({ claveEnvio: clave, zonaId, clienteId: cliente.id, descripcion: desc, observaciones: obs })
        : await crearQuejaAction({ claveEnvio: clave, zonaId, clienteId: cliente.id, descripcion: desc, fechaReclamo: fecha });
      if (!r.ok) return setError(r.error);
      router.push(`/${tipo === "pendiente" ? "pendientes" : "quejas"}/${r.data!.id}?creado=1`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="text-sm sm:col-span-2"><span className="text-slate-500">Responsable:</span> <b>{responsable}</b></div>
        <SelectorZona zonas={zonas} zonaId={zonaId} onChange={(z) => { setZonaId(z); setCliente(null); }} />
        {tipo === "queja" ? (
          <div>
            <label className="label" htmlFor="fecha">Fecha del reclamo</label>
            <input id="fecha" type="date" className="input" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} required />
          </div>
        ) : <div className="text-sm"><span className="text-slate-500">Fecha:</span> <b>hoy</b></div>}
        <div className="sm:col-span-2"><SelectorCliente zonaId={zonaId} cliente={cliente} onChange={setCliente} /></div>
      </div>
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className={tipo === "queja" ? "sm:col-span-2" : ""}>
          <label className="label" htmlFor="desc">{tipo === "pendiente" ? "Descripción del pendiente *" : "Descripción de la queja *"}</label>
          <textarea id="desc" className="input" rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={1000} required />
        </div>
        {tipo === "pendiente" && (
          <div>
            <label className="label" htmlFor="obs">Observaciones</label>
            <textarea id="obs" className="input" rows={4} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={1000} />
          </div>
        )}
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex justify-end"><button className="btn-primary btn-big w-full sm:w-auto" disabled={pending}>{pending ? "Guardando…" : tipo === "pendiente" ? "Registrar pendiente" : "Registrar queja"}</button></div>
    </form>
  );
}
