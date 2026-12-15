"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { crearNotaCreditoAction } from "@/app/actions/reparto";
import { EditorProductos, type Linea, nuevaLinea } from "./EditorProductos";
import { type ClienteSel, SelectorCliente, SelectorZona } from "./SelectorCliente";
import { Aviso } from "./ui";

export function FormNotaCredito({ zonas, repartidor, fecha }: { zonas: { value: number; label: string }[]; repartidor: string; fecha: string }) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const [zonaId, setZonaId] = useState<number | "">("");
  const [cliente, setCliente] = useState<ClienteSel | null>(null);
  const [lineas, setLineas] = useState<Linea[]>([nuevaLinea()]);
  const [factura, setFactura] = useState("");
  const [motivo, setMotivo] = useState("");
  const [obs, setObs] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const validas = lineas.filter((l) => l.codigo.trim());
    if (!zonaId || !cliente) return setError("Seleccioná zona y cliente.");
    if (validas.length === 0) return setError("Agregá al menos un producto involucrado.");
    if (validas.some((l) => !l.nombre || l.error)) return setError("Hay códigos de producto inválidos.");
    if (!motivo.trim()) return setError("Indicá el motivo.");
    start(async () => {
      const r = await crearNotaCreditoAction({ claveEnvio: clave, zonaId, clienteId: cliente.id, numeroFactura: factura, motivo, observaciones: obs, items: validas.map((l) => ({ codigo: l.codigo, cantidad: l.cantidad })) });
      if (!r.ok) return setError(r.error);
      router.push(`/notas-credito/${r.data!.id}?creada=1`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <Aviso tipo="warn">Esto es una <b>solicitud interna</b>. No es un comprobante fiscal ni una nota de crédito electrónica.</Aviso>
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="text-sm"><span className="text-slate-500">Repartidor responsable:</span> <b>{repartidor}</b></div>
        <div className="text-sm"><span className="text-slate-500">Fecha:</span> <b>{fecha}</b></div>
        <SelectorZona zonas={zonas} zonaId={zonaId} onChange={(z) => { setZonaId(z); setCliente(null); }} />
        <div>
          <label className="label" htmlFor="factura">N° de factura (si corresponde)</label>
          <input id="factura" className="input" value={factura} onChange={(e) => setFactura(e.target.value)} maxLength={60} />
        </div>
        <div className="sm:col-span-2"><SelectorCliente zonaId={zonaId} cliente={cliente} onChange={setCliente} /></div>
      </div>
      <div className="card space-y-3">
        <h2 className="font-semibold text-slate-700">Productos involucrados</h2>
        <EditorProductos lineas={lineas} setLineas={setLineas} />
      </div>
      <div className="card grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="motivo">Motivo *</label>
          <textarea id="motivo" className="input" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={1000} placeholder="Ej.: mercadería vencida, rotura, faltante…" required />
        </div>
        <div>
          <label className="label" htmlFor="obs">Observaciones</label>
          <textarea id="obs" className="input" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={1000} />
        </div>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex justify-end"><button className="btn-primary btn-big w-full sm:w-auto" disabled={pending}>{pending ? "Guardando…" : "Registrar solicitud de nota de crédito"}</button></div>
    </form>
  );
}
