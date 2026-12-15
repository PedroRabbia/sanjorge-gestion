"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Resultado } from "@/lib/acciones";
import { Aviso, ETIQUETA_ESTADO } from "./ui";

/** Control genérico para cambiar el estado de un registro, con texto opcional/obligatorio. */
export function CambioEstado({
  estados, actual, accion, textoLabel, textoObligatorioPara = [], compacto,
}: {
  estados: string[];
  actual: string;
  accion: (estado: string, texto: string) => Promise<Resultado<unknown>>;
  textoLabel: string;
  textoObligatorioPara?: string[];
  compacto?: boolean;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState(estados.find((e) => e !== actual) ?? actual);
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; t: string } | null>(null);
  const [pending, start] = useTransition();
  const obligatorio = textoObligatorioPara.includes(estado);

  return (
    <form
      className={compacto ? "space-y-2" : "space-y-3"}
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await accion(estado, texto);
          if (r.ok) { setMsg({ tipo: "ok", t: r.mensaje ?? "Guardado." }); setTexto(""); router.refresh(); }
          else setMsg({ tipo: "error", t: r.error });
        });
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <select className="input sm:w-56" value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Nuevo estado">
          {estados.map((e) => <option key={e} value={e} disabled={e === actual}>{ETIQUETA_ESTADO[e] ?? e}{e === actual ? " (actual)" : ""}</option>)}
        </select>
        <button className="btn-primary" disabled={pending || estado === actual || (obligatorio && !texto.trim())}>{pending ? "Guardando…" : "Cambiar estado"}</button>
      </div>
      <textarea className="input" rows={compacto ? 2 : 3} placeholder={`${textoLabel}${obligatorio ? " (obligatorio)" : " (opcional)"}`} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} aria-label={textoLabel} />
      {msg && <Aviso tipo={msg.tipo}>{msg.t}</Aviso>}
    </form>
  );
}
