"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { crearPedidoAction, editarPedidoAction } from "@/app/actions/pedidos";
import { EditorProductos, type Linea, nuevaLinea } from "./EditorProductos";
import { type ClienteSel, SelectorCliente, SelectorZona } from "./SelectorCliente";
import { Aviso } from "./ui";

type Props = {
  zonas: { value: number; label: string }[];
  vendedor: string;
  editar?: { id: number; version: number; numero: number; zonaId: number; cliente: ClienteSel; observaciones: string; lineas: { codigo: string; nombre: string; cantidad: string }[] };
};

export function FormPedido({ zonas, vendedor, editar }: Props) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const [zonaId, setZonaId] = useState<number | "">(editar?.zonaId ?? "");
  const [cliente, setCliente] = useState<ClienteSel | null>(editar?.cliente ?? null);
  const [lineas, setLineas] = useState<Linea[]>(editar ? editar.lineas.map((l) => nuevaLinea(l)) : [nuevaLinea()]);
  const [obs, setObs] = useState(editar?.observaciones ?? "");
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const validas = lineas.filter((l) => l.codigo.trim());
  const zonaNombre = zonas.find((z) => z.value === zonaId)?.label;

  function revisar() {
    setError(null);
    if (!zonaId) return setError("Seleccioná la zona.");
    if (!cliente) return setError("Seleccioná el cliente.");
    if (validas.length === 0) return setError("Agregá al menos un producto.");
    const mal = validas.find((l) => !l.nombre || l.error || l.nombre === "Buscando…");
    if (mal) return setError(`Revisá el código ${mal.codigo}: no se encontró el producto.`);
    const sinCant = validas.find((l) => !/^\d+([.,]\d{1,2})?$/.test(l.cantidad.trim()) || Number(l.cantidad.replace(",", ".")) <= 0);
    if (sinCant) return setError(`Ingresá una cantidad válida para ${sinCant.codigo}.`);
    setRevisando(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function enviar() {
    setError(null);
    start(async () => {
      const datos = { zonaId: zonaId as number, clienteId: cliente!.id, observaciones: obs, items: validas.map((l) => ({ codigo: l.codigo, cantidad: l.cantidad })) };
      const r = editar ? await editarPedidoAction(editar.id, editar.version, datos) : await crearPedidoAction({ ...datos, claveEnvio: clave });
      if (!r.ok) {
        setError(r.error);
        setRevisando(false);
        return;
      }
      router.push(`/pedidos/${r.data!.id}?${editar ? "modificado" : "enviado"}=1`);
      router.refresh();
    });
  }

  if (revisando) {
    return (
      <div className="space-y-4">
        <div className="card">
          <h2 className="mb-3 text-lg font-bold">Revisá el pedido antes de enviarlo</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-slate-500">Vendedor</dt><dd className="font-semibold">{vendedor}</dd></div>
            <div><dt className="text-slate-500">Zona</dt><dd className="font-semibold">{zonaNombre}</dd></div>
            <div><dt className="text-slate-500">Cliente</dt><dd className="font-semibold">{cliente?.nombre}</dd></div>
            <div><dt className="text-slate-500">N° de cuenta</dt><dd className="font-semibold">{cliente?.numeroCuenta}</dd></div>
          </dl>
          <div className="table-wrap mt-4">
            <table className="table">
              <thead><tr><th>Código</th><th>Producto</th><th className="text-right">Cantidad</th></tr></thead>
              <tbody>
                {validas.map((l) => <tr key={l.key}><td className="font-mono">{l.codigo}</td><td className="whitespace-normal">{l.nombre}</td><td className="text-right font-semibold">{l.cantidad}</td></tr>)}
              </tbody>
            </table>
          </div>
          {obs && <p className="mt-3 text-sm"><b>Observaciones:</b> {obs}</p>}
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary btn-big" onClick={() => setRevisando(false)} disabled={pending}>← Volver a editar</button>
          <button type="button" className="btn-success btn-big" onClick={enviar} disabled={pending}>
            {pending ? "Enviando…" : editar ? "GUARDAR Y REENVIAR A SONIA SUÁREZ" : "ENVIAR A SONIA SUÁREZ ✅"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-700">1. Zona y cliente</h2>
        <SelectorZona zonas={zonas} zonaId={zonaId} onChange={(z) => { setZonaId(z); setCliente(null); }} grande />
        <SelectorCliente zonaId={zonaId} cliente={cliente} onChange={setCliente} />
      </div>
      <div className="card space-y-3">
        <h2 className="font-semibold text-slate-700">2. Productos</h2>
        <p className="text-sm text-slate-500">Escribí el código y presioná Enter: el nombre se completa solo. Enter en la cantidad agrega otra línea.</p>
        <EditorProductos lineas={lineas} setLineas={setLineas} />
      </div>
      <div className="card">
        <label className="label" htmlFor="obs">3. Observaciones (opcional)</label>
        <textarea id="obs" className="input" rows={3} maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ej.: entregar por la mañana" />
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex justify-end">
        <button type="button" className="btn-primary btn-big w-full sm:w-auto" onClick={revisar}>Revisar pedido →</button>
      </div>
    </div>
  );
}
