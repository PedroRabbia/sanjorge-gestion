"use client";

import { useEffect, useRef, useState } from "react";

export type ClienteSel = { id: number; nombre: string; numeroCuenta: string; localidad?: string | null; direccion?: string | null };
type Zona = { value: number; label: string };

export function SelectorZona({ zonas, zonaId, onChange, grande }: { zonas: Zona[]; zonaId: number | ""; onChange: (id: number | "") => void; grande?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor="zona">Zona</label>
      <select id="zona" className={`input ${grande ? "py-3 text-lg font-semibold" : ""}`} value={zonaId} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : "")} required>
        <option value="">Seleccioná la zona…</option>
        {zonas.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
      </select>
    </div>
  );
}

export function SelectorCliente({ zonaId, cliente, onChange }: { zonaId: number | ""; cliente: ClienteSel | null; onChange: (c: ClienteSel | null) => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<ClienteSel[]>([]);
  const [cargando, setCargando] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!zonaId || cliente) return;
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(async () => {
      setCargando(true);
      try {
        const r = await fetch(`/api/clientes?zonaId=${zonaId}&q=${encodeURIComponent(q)}`);
        if (r.ok) setRes(await r.json());
      } finally {
        setCargando(false);
      }
    }, 250);
    return () => { if (t.current) clearTimeout(t.current); };
  }, [q, zonaId, cliente]);

  if (!zonaId) return <p className="text-sm text-slate-500">Primero seleccioná la zona.</p>;

  if (cliente) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 p-3">
        <div>
          <div className="font-semibold">{cliente.nombre}</div>
          <div className="text-sm text-slate-700">N° de cuenta: <b>{cliente.numeroCuenta}</b></div>
          {(cliente.direccion || cliente.localidad) && <div className="text-xs text-slate-500">{[cliente.direccion, cliente.localidad].filter(Boolean).join(" · ")}</div>}
        </div>
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => { onChange(null); setQ(""); }}>Cambiar</button>
      </div>
    );
  }

  return (
    <div>
      <label className="label" htmlFor="buscar-cliente">Buscar cliente</label>
      <input id="buscar-cliente" className="input" placeholder="Nombre o número de cuenta" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white">
        {cargando && res.length === 0 && <p className="p-3 text-sm text-slate-500">Buscando…</p>}
        {!cargando && res.length === 0 && <p className="p-3 text-sm text-slate-500">No hay clientes que coincidan en esta zona.</p>}
        {res.map((c) => (
          <button type="button" key={c.id} onClick={() => onChange(c)} className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 text-left last:border-0 hover:bg-brand-50">
            <span>
              <span className="block font-medium">{c.nombre}</span>
              {c.localidad && <span className="block text-xs text-slate-500">{c.localidad}</span>}
            </span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">{c.numeroCuenta}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
