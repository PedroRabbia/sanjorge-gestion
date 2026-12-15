"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { aceptarPedidoAction, facturarPedidoAction, observarPedidoAction } from "@/app/actions/pedidos";
import { Aviso } from "./ui";

/** Botones de Sonia: ACEPTAR y FACTURADO son acciones separadas. */
export function AccionesPedido({ id, version, estado, compacto }: { id: number; version: number; estado: string; compacto?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [modo, setModo] = useState<"" | "observar" | "facturar">("");
  const [texto, setTexto] = useState("");

  function correr(fn: () => Promise<{ ok: boolean; error?: string; mensaje?: string }>) {
    setMsg(null);
    start(async () => {
      const r = await fn();
      if (r.ok) {
        setMsg({ tipo: "ok", texto: r.mensaje ?? "Listo." });
        setModo("");
        setTexto("");
        router.refresh();
      } else setMsg({ tipo: "error", texto: r.error ?? "Error" });
    });
  }

  const big = compacto ? "" : "btn-big";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {estado === "NUEVO" && (
          <button className={`btn-primary ${big}`} disabled={pending} onClick={() => correr(() => aceptarPedidoAction(id, version))}>ACEPTAR ✅</button>
        )}
        {estado === "ACEPTADO" && (
          <button className={`btn-success ${big}`} disabled={pending} onClick={() => setModo(modo === "facturar" ? "" : "facturar")}>FACTURADO ✅</button>
        )}
        {(estado === "NUEVO" || estado === "ACEPTADO") && (
          <button className={`btn-secondary ${big} border-red-300 text-red-700`} disabled={pending} onClick={() => setModo(modo === "observar" ? "" : "observar")}>Observar / devolver</button>
        )}
      </div>
      {modo === "facturar" && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="mb-2 text-sm text-emerald-900">Confirmá que ya lo facturaste en el sistema externo. Podés anotar el número de factura (opcional).</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input" placeholder="N° de factura externa (opcional)" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={60} />
            <button className="btn-success" disabled={pending} onClick={() => correr(() => facturarPedidoAction(id, version, texto))}>Confirmar FACTURADO</button>
          </div>
        </div>
      )}
      {modo === "observar" && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3">
          <label className="mb-1 block text-sm text-red-900" htmlFor={`obs-${id}`}>¿Qué hay que corregir o aclarar? El pedido vuelve al vendedor.</label>
          <textarea id={`obs-${id}`} className="input" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} />
          <button className="btn-danger mt-2" disabled={pending || !texto.trim()} onClick={() => correr(() => observarPedidoAction(id, version, texto))}>Devolver con observación</button>
        </div>
      )}
      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
    </div>
  );
}
