"use client";

import { useRef, useState } from "react";

export type Linea = { key: string; codigo: string; nombre: string; cantidad: string; error?: string };

let n = 0;
export const nuevaLinea = (l?: Partial<Linea>): Linea => ({ key: `l${++n}-${Date.now()}`, codigo: "", nombre: "", cantidad: "", ...l });

/** Carga de productos por código: al ingresar el código se completa el nombre automáticamente. */
export function EditorProductos({ lineas, setLineas }: { lineas: Linea[]; setLineas: (f: (l: Linea[]) => Linea[]) => void }) {
  const cantRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const codRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<{ codigo: string; nombre: string }[]>([]);

  const actualizar = (key: string, cambios: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.key === key ? { ...l, ...cambios } : l)));

  async function buscarCodigo(key: string, codigo: string) {
    const cod = codigo.trim().toUpperCase();
    if (!cod) return actualizar(key, { nombre: "", error: undefined });
    actualizar(key, { codigo: cod, nombre: "Buscando…", error: undefined });
    const r = await fetch(`/api/productos?codigo=${encodeURIComponent(cod)}`);
    const data: { codigo: string; nombre: string }[] = r.ok ? await r.json() : [];
    if (data[0]) {
      actualizar(key, { nombre: data[0].nombre, error: undefined });
      cantRefs.current[key]?.focus();
    } else actualizar(key, { nombre: "", error: "Código inexistente" });
  }

  function agregar(l?: Partial<Linea>) {
    const nueva = nuevaLinea(l);
    setLineas((ls) => [...ls.filter((x) => x.codigo || x.cantidad), nueva]);
    setTimeout(() => (l?.codigo ? cantRefs.current[nueva.key] : codRefs.current[nueva.key])?.focus(), 50);
  }

  async function buscarNombre(q: string) {
    setBusqueda(q);
    if (q.trim().length < 2) return setResultados([]);
    const r = await fetch(`/api/productos?q=${encodeURIComponent(q.trim())}`);
    setResultados(r.ok ? await r.json() : []);
  }

  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[8rem_1fr_7rem_2.5rem] gap-2 px-1 text-xs font-semibold uppercase text-slate-500 sm:grid">
        <span>Código</span><span>Producto</span><span>Cantidad</span><span />
      </div>
      {lineas.map((l, i) => (
        <div key={l.key} className="grid grid-cols-[1fr_6rem_2.5rem] gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[8rem_1fr_7rem_2.5rem] sm:border-0 sm:p-0">
          <input
            ref={(el) => { codRefs.current[l.key] = el; }}
            aria-label={`Código producto ${i + 1}`}
            className={`input col-span-3 font-mono uppercase sm:col-span-1 ${l.error ? "border-red-400" : ""}`}
            placeholder="Código"
            value={l.codigo}
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(e) => actualizar(l.key, { codigo: e.target.value.toUpperCase(), nombre: "", error: undefined })}
            onBlur={(e) => { if (e.target.value && !l.nombre) buscarCodigo(l.key, e.target.value); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscarCodigo(l.key, l.codigo); } }}
          />
          <div className={`col-span-3 flex items-center px-1 text-sm sm:col-span-1 ${l.error ? "text-red-600" : "text-slate-800"}`}>{l.error ?? (l.nombre || <span className="text-slate-400">—</span>)}</div>
          <input
            ref={(el) => { cantRefs.current[l.key] = el; }}
            aria-label={`Cantidad producto ${i + 1}`}
            className="input col-span-2 sm:col-span-1"
            placeholder="Cant."
            inputMode="decimal"
            value={l.cantidad}
            onChange={(e) => actualizar(l.key, { cantidad: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregar(); } }}
          />
          <button type="button" aria-label="Quitar" className="rounded-lg text-lg text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setLineas((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [nuevaLinea()]))}>✕</button>
        </div>
      ))}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <button type="button" className="btn-secondary" onClick={() => agregar()}>+ Agregar producto</button>
        <div className="relative flex-1">
          <input className="input" placeholder="¿No sabés el código? Buscá por nombre…" value={busqueda} onChange={(e) => buscarNombre(e.target.value)} />
          {resultados.length > 0 && (
            <div className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
              {resultados.map((p) => (
                <button type="button" key={p.codigo} className="flex w-full gap-3 border-b border-slate-100 px-3 py-2 text-left text-sm hover:bg-brand-50"
                  onClick={() => { agregar({ codigo: p.codigo, nombre: p.nombre }); setBusqueda(""); setResultados([]); }}>
                  <span className="font-mono text-xs text-slate-500">{p.codigo}</span>{p.nombre}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
