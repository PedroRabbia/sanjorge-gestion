"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { crearCierreAction, modificarCierreAction } from "@/app/actions/reparto";
import { calcularNroFinal, formatCentavos, parseMontoACentavos } from "@/lib/money";
import { Aviso } from "./ui";

type Gasto = { key: string; tipo: "COMBUSTIBLE" | "OTRO"; descripcion: string; importe: string };
type Recibo = { key: string; numeroRecibo: string; clienteId: number | null; clienteNombre: string; importe: string; observaciones: string };
type ClienteOp = { id: number; nombre: string; numeroCuenta: string };

let k = 0;
const key = () => `k${++k}`;
const gastoVacio = (): Gasto => ({ key: key(), tipo: "COMBUSTIBLE", descripcion: "", importe: "" });
const reciboVacio = (): Recibo => ({ key: key(), numeroRecibo: "", clienteId: null, clienteNombre: "", importe: "", observaciones: "" });

export type DatosCierre = {
  zonaId: number; fecha: string; nroCuenta: string; suma: string; descuento: string; observaciones: string;
  gastos: Omit<Gasto, "key">[]; recibos: Omit<Recibo, "key">[];
};

const cent = (s: string) => (s.trim() === "" ? 0 : parseMontoACentavos(s));

export function FormCierre({ zonas, repartidor, hoy, editar }: { zonas: { value: number; label: string }[]; repartidor: string; hoy: string; editar?: { id: number; version: number; numero: number; datos: DatosCierre } }) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const d = editar?.datos;
  const [zonaId, setZonaId] = useState<number | "">(d?.zonaId ?? "");
  const [fecha, setFecha] = useState(d?.fecha ?? hoy);
  const [nroCuenta, setNroCuenta] = useState(d?.nroCuenta ?? "");
  const [suma, setSuma] = useState(d?.suma ?? "");
  const [descuento, setDescuento] = useState(d?.descuento ?? "");
  const [obs, setObs] = useState(d?.observaciones ?? "");
  const [gastos, setGastos] = useState<Gasto[]>(d ? d.gastos.map((g) => ({ ...g, key: key() })) : []);
  const [recibos, setRecibos] = useState<Recibo[]>(d ? d.recibos.map((r) => ({ ...r, key: key() })) : []);
  const [duplicado, setDuplicado] = useState(false);
  const [pedirDuplicado, setPedirDuplicado] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [clientes, setClientes] = useState<ClienteOp[]>([]);

  const zonaNombre = zonas.find((z) => z.value === zonaId)?.label ?? "";

  useEffect(() => {
    if (!zonaId) return;
    fetch(`/api/clientes?zonaId=${zonaId}`).then((r) => (r.ok ? r.json() : [])).then(setClientes).catch(() => {});
  }, [zonaId]);

  const c = useMemo(() => {
    const nc = cent(nroCuenta), s = cent(suma), ds = cent(descuento);
    const ok = nc !== null && s !== null && ds !== null && nroCuenta.trim() !== "";
    const tg = gastos.reduce((a, g) => a + (cent(g.importe) ?? 0), 0);
    const tr = recibos.reduce((a, r) => a + (cent(r.importe) ?? 0), 0);
    // NRO. FINAL = NRO. DE CUENTA - SUMA - DESCUENTO
    return { ok, nc, s, ds, final: ok ? calcularNroFinal(nc!, s!, ds!) : null, tg, tr };
  }, [nroCuenta, suma, descuento, gastos, recibos]);

  async function buscarClientes(q: string) {
    if (!zonaId) return;
    const r = await fetch(`/api/clientes?zonaId=${zonaId}&q=${encodeURIComponent(q)}`);
    if (r.ok) setClientes(await r.json());
  }

  function revisar() {
    setError(null);
    if (!zonaId) return setError("Seleccioná la zona.");
    if (!fecha) return setError("Indicá la fecha del reparto.");
    if (!c.ok) return setError("Revisá los importes: Nro. de cuenta es obligatorio y los importes deben tener formato 1.000.000,50");
    for (const [i, g] of gastos.entries()) {
      if (cent(g.importe) === null || !g.importe.trim()) return setError(`Importe inválido en el gasto ${i + 1}.`);
      if (g.tipo === "OTRO" && !g.descripcion.trim()) return setError(`Describí el gasto ${i + 1}.`);
    }
    for (const [i, r] of recibos.entries()) {
      if (cent(r.importe) === null || !r.importe.trim()) return setError(`Importe inválido en el recibo ${i + 1}.`);
      if (!r.clienteNombre.trim()) return setError(`Indicá el cliente del recibo ${i + 1}.`);
    }
    setRevisando(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function guardar() {
    setError(null);
    const datos = {
      zonaId: zonaId as number, fecha, nroCuenta, suma, descuento, observaciones: obs,
      gastos: gastos.map((g) => ({ tipo: g.tipo, descripcion: g.descripcion, importe: g.importe })),
      recibos: recibos.map((r) => ({ numeroRecibo: r.numeroRecibo, clienteId: r.clienteId, clienteNombre: r.clienteNombre, importe: r.importe, observaciones: r.observaciones })),
    };
    start(async () => {
      const r = editar
        ? await modificarCierreAction(editar.id, editar.version, datos, motivo)
        : await crearCierreAction({ ...datos, claveEnvio: clave, confirmarDuplicado: duplicado });
      if (!r.ok) {
        if (r.error.includes("Es otro reparto del mismo día")) setPedirDuplicado(true);
        setError(r.error);
        setRevisando(false);
        return;
      }
      router.push(`/cierres/${r.data!.id}?${editar ? "modificado" : "creado"}=1`);
      router.refresh();
    });
  }

  const upG = (kk: string, ch: Partial<Gasto>) => setGastos((gs) => gs.map((g) => (g.key === kk ? { ...g, ...ch } : g)));
  const upR = (kk: string, ch: Partial<Recibo>) => setRecibos((rs) => rs.map((r) => (r.key === kk ? { ...r, ...ch } : r)));

  const resumen = (
    <div className="card">
      <div className="mb-3 text-center text-lg font-black uppercase tracking-wide text-brand-800">Cierre de reparto{zonaNombre ? ` – ${zonaNombre}` : ""}</div>
      <dl className="space-y-2 text-base">
        <Fila l="NRO. DE CUENTA" v={c.nc} />
        <Fila l="− SUMA" v={c.s} />
        <Fila l="− DESCUENTO" v={c.ds} />
        <div className="flex items-center justify-between rounded-lg bg-brand-700 px-3 py-3 text-white">
          <dt className="font-bold">NRO. FINAL</dt>
          <dd className="text-2xl font-black tabular-nums">{c.final === null ? "—" : formatCentavos(c.final)}</dd>
        </div>
        <p className="text-center text-xs text-slate-500">NRO. FINAL = NRO. DE CUENTA − SUMA − DESCUENTO</p>
        <Fila l="Gastos (aparte)" v={c.tg} chico />
        <Fila l="Recibos cobrados (aparte)" v={c.tr} chico />
      </dl>
    </div>
  );

  if (revisando) {
    return (
      <div className="space-y-4">
        <Aviso tipo="info">Revisá el cierre. Una vez guardado, sólo el administrador puede modificarlo.</Aviso>
        <div className="grid gap-4 lg:grid-cols-2">
          {resumen}
          <div className="card space-y-3 text-sm">
            <div><span className="text-slate-500">Repartidor:</span> <b>{repartidor}</b> · <span className="text-slate-500">Fecha:</span> <b>{fecha.split("-").reverse().join("/")}</b></div>
            <div>
              <h3 className="font-semibold">Gastos ({gastos.length})</h3>
              {gastos.length === 0 ? <p className="text-slate-500">Sin gastos.</p> : <ul>{gastos.map((g) => <li key={g.key}>{g.tipo === "COMBUSTIBLE" ? "Combustible" : "Otro"}{g.descripcion ? ` – ${g.descripcion}` : ""}: <b>{formatCentavos(cent(g.importe) ?? 0)}</b></li>)}</ul>}
            </div>
            <div>
              <h3 className="font-semibold">Recibos ({recibos.length})</h3>
              {recibos.length === 0 ? <p className="text-slate-500">Sin recibos.</p> : <ul>{recibos.map((r) => <li key={r.key}>{r.numeroRecibo ? `N° ${r.numeroRecibo} · ` : ""}{r.clienteNombre}: <b>{formatCentavos(cent(r.importe) ?? 0)}</b></li>)}</ul>}
            </div>
            {obs && <p><b>Observaciones:</b> {obs}</p>}
            {editar && (
              <div>
                <label className="label" htmlFor="motivo">Motivo de la modificación (obligatorio)</label>
                <textarea id="motivo" className="input" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} />
              </div>
            )}
          </div>
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary btn-big" onClick={() => setRevisando(false)} disabled={pending}>← Volver a editar</button>
          <button type="button" className="btn-success btn-big" onClick={guardar} disabled={pending || (!!editar && !motivo.trim())}>{pending ? "Guardando…" : editar ? "Guardar modificación" : "CONFIRMAR Y GUARDAR CIERRE ✅"}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="card grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="zona">Zona</label>
            <select id="zona" className="input py-3 text-lg font-semibold" value={zonaId} onChange={(e) => setZonaId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Seleccioná la zona…</option>
              {zonas.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="fecha">Fecha del reparto</label>
            <input id="fecha" type="date" className="input py-3" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} />
          </div>
          {zonaNombre && <div className="rounded-lg bg-brand-50 p-3 text-center text-lg font-black uppercase text-brand-800 sm:col-span-2">Cierre de reparto – {zonaNombre}</div>}
        </div>

        <div className="card grid gap-4 sm:grid-cols-3">
          <Importe id="nroCuenta" label="NRO. DE CUENTA" ayuda="Dinero de las facturas del reparto" valor={nroCuenta} set={setNroCuenta} />
          <Importe id="suma" label="SUMA" ayuda="Dinero que entregan a cuenta" valor={suma} set={setSuma} />
          <Importe id="descuento" label="DESCUENTO" ayuda="Dinero de los pedidos enviados en este reparto" valor={descuento} set={setDescuento} />
        </div>

        <div className="card space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Gastos varios</h2><span className="text-sm text-slate-500">Total: <b>{formatCentavos(c.tg)}</b></span></div>
          {gastos.map((g, i) => (
            <div key={g.key} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[10rem_1fr_10rem_2.5rem] sm:border-0 sm:p-0">
              <select className="input" value={g.tipo} onChange={(e) => upG(g.key, { tipo: e.target.value as Gasto["tipo"] })} aria-label={`Tipo gasto ${i + 1}`}>
                <option value="COMBUSTIBLE">Combustible</option>
                <option value="OTRO">Otro gasto</option>
              </select>
              <input className="input" placeholder={g.tipo === "OTRO" ? "Descripción del gasto *" : "Descripción (opcional)"} value={g.descripcion} onChange={(e) => upG(g.key, { descripcion: e.target.value })} maxLength={300} aria-label={`Descripción gasto ${i + 1}`} />
              <input className="input text-right" inputMode="decimal" placeholder="Importe" value={g.importe} onChange={(e) => upG(g.key, { importe: e.target.value })} aria-label={`Importe gasto ${i + 1}`} />
              <button type="button" className="rounded-lg text-lg text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setGastos((gs) => gs.filter((x) => x.key !== g.key))} aria-label="Quitar gasto">✕</button>
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={() => setGastos((gs) => [...gs, gastoVacio()])}>+ Agregar gasto</button>
        </div>

        <div className="card space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Recibos (dinero cobrado en el reparto)</h2><span className="text-sm text-slate-500">Total: <b>{formatCentavos(c.tr)}</b></span></div>
          <datalist id="clientes-zona">{clientes.map((cl) => <option key={cl.id} value={`${cl.nombre} (${cl.numeroCuenta})`} />)}</datalist>
          {recibos.map((r, i) => (
            <div key={r.key} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[8rem_1fr_10rem_2.5rem]">
              <input className="input" placeholder="N° recibo" value={r.numeroRecibo} onChange={(e) => upR(r.key, { numeroRecibo: e.target.value })} maxLength={60} aria-label={`Número recibo ${i + 1}`} />
              <input className="input" list="clientes-zona" placeholder="Cliente *" value={r.clienteNombre} aria-label={`Cliente recibo ${i + 1}`}
                onChange={(e) => {
                  const v = e.target.value;
                  const m = clientes.find((cl) => `${cl.nombre} (${cl.numeroCuenta})` === v);
                  upR(r.key, { clienteNombre: v, clienteId: m?.id ?? null });
                  if (!m && v.length >= 2) buscarClientes(v);
                }} />
              <input className="input text-right" inputMode="decimal" placeholder="Importe cobrado" value={r.importe} onChange={(e) => upR(r.key, { importe: e.target.value })} aria-label={`Importe recibo ${i + 1}`} />
              <button type="button" className="rounded-lg text-lg text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setRecibos((rs) => rs.filter((x) => x.key !== r.key))} aria-label="Quitar recibo">✕</button>
              <input className="input col-span-2 sm:col-span-4" placeholder="Observaciones del recibo" value={r.observaciones} onChange={(e) => upR(r.key, { observaciones: e.target.value })} maxLength={500} aria-label={`Observaciones recibo ${i + 1}`} />
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={() => setRecibos((rs) => [...rs, reciboVacio()])}>+ Agregar recibo</button>
        </div>

        <div className="card">
          <label className="label" htmlFor="obs">Observaciones del cierre</label>
          <textarea id="obs" className="input" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={2000} />
        </div>
      </div>

      <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        {resumen}
        {pedirDuplicado && !editar && (
          <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={duplicado} onChange={(e) => setDuplicado(e.target.checked)} />
            Es otro reparto del mismo día (no es un cierre repetido)
          </label>
        )}
        {error && <Aviso tipo="error">{error}</Aviso>}
        <button type="button" className="btn-primary btn-big w-full" onClick={revisar}>Revisar cierre →</button>
      </div>
    </div>
  );
}

function Importe({ id, label, ayuda, valor, set }: { id: string; label: string; ayuda: string; valor: string; set: (v: string) => void }) {
  const invalido = valor.trim() !== "" && parseMontoACentavos(valor) === null;
  return (
    <div>
      <label className="label font-bold" htmlFor={id}>{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
        <input id={id} className={`input pl-7 text-right text-lg font-semibold tabular-nums ${invalido ? "border-red-400" : ""}`} inputMode="decimal" placeholder="0" value={valor} onChange={(e) => set(e.target.value)} />
      </div>
      <p className={`mt-1 text-xs ${invalido ? "text-red-600" : "text-slate-500"}`}>{invalido ? "Formato inválido (ej.: 1.000.000,50)" : ayuda}</p>
    </div>
  );
}

function Fila({ l, v, chico }: { l: string; v: number | null; chico?: boolean }) {
  return (
    <div className={`flex items-center justify-between border-b border-slate-100 pb-1 ${chico ? "text-sm text-slate-600" : ""}`}>
      <dt className={chico ? "" : "font-semibold"}>{l}</dt>
      <dd className="tabular-nums">{v === null ? "—" : formatCentavos(v)}</dd>
    </div>
  );
}
