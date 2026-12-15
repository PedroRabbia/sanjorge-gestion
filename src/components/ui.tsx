import Link from "next/link";
import type { ReactNode } from "react";

const COLORES: Record<string, string> = {
  NUEVO: "bg-sky-100 text-sky-800 ring-sky-200",
  ACEPTADO: "bg-amber-100 text-amber-800 ring-amber-200",
  FACTURADO: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  OBSERVADO: "bg-red-100 text-red-800 ring-red-200",
  SOLICITADA: "bg-sky-100 text-sky-800 ring-sky-200",
  PENDIENTE_REVISION: "bg-amber-100 text-amber-800 ring-amber-200",
  APROBADA: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  RECHAZADA: "bg-red-100 text-red-800 ring-red-200",
  RESUELTA: "bg-slate-200 text-slate-800 ring-slate-300",
  PENDIENTE: "bg-red-100 text-red-800 ring-red-200",
  EN_PROCESO: "bg-amber-100 text-amber-800 ring-amber-200",
  RESUELTO: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  NUEVA: "bg-red-100 text-red-800 ring-red-200",
  EN_REVISION: "bg-violet-100 text-violet-800 ring-violet-200",
  CERRADA: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  CONFIRMADO: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  ANULADO: "bg-slate-200 text-slate-700 ring-slate-300 line-through",
};

export const ETIQUETA_ESTADO: Record<string, string> = {
  NUEVO: "Nuevo", ACEPTADO: "Aceptado", FACTURADO: "Facturado", OBSERVADO: "Observado",
  SOLICITADA: "Solicitada", PENDIENTE_REVISION: "Pendiente de revisión", APROBADA: "Aprobada", RECHAZADA: "Rechazada", RESUELTA: "Resuelta",
  PENDIENTE: "Pendiente", EN_PROCESO: "En proceso", RESUELTO: "Resuelto",
  NUEVA: "Nueva", EN_REVISION: "En revisión", CERRADA: "Cerrada",
  CONFIRMADO: "Confirmado", ANULADO: "Anulado",
};

export function Estado({ estado }: { estado: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${COLORES[estado] ?? "bg-slate-100 text-slate-700 ring-slate-200"}`}>
      {ETIQUETA_ESTADO[estado] ?? estado}
    </span>
  );
}

export function Titulo({ children, sub, acciones }: { children: ReactNode; sub?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{children}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">{children}</div>;
}

export function Dato({ label, children, grande }: { label: string; children: ReactNode; grande?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-0.5 ${grande ? "text-lg font-semibold" : "text-sm"} text-slate-900`}>{children || "-"}</dd>
    </div>
  );
}

export function Tarjeta({ href, titulo, valor, detalle, color = "brand" }: { href: string; titulo: string; valor: ReactNode; detalle?: string; color?: "brand" | "red" | "amber" | "emerald" | "slate" }) {
  const c = { brand: "text-brand-600", red: "text-red-600", amber: "text-amber-600", emerald: "text-emerald-600", slate: "text-slate-700" }[color];
  return (
    <Link href={href} className="card block transition hover:border-brand-300 hover:shadow-md">
      <div className="text-sm font-medium text-slate-600">{titulo}</div>
      <div className={`mt-1 text-3xl font-bold ${c}`}>{valor}</div>
      {detalle && <div className="mt-1 text-xs text-slate-500">{detalle}</div>}
    </Link>
  );
}

export function BotonGrande({ href, icon, titulo, desc }: { href: string; icon: string; titulo: string; desc?: string }) {
  return (
    <Link href={href} className="card flex items-center gap-4 transition hover:border-brand-400 hover:bg-brand-50 active:scale-[.99]">
      <span className="text-3xl" aria-hidden>{icon}</span>
      <span>
        <span className="block text-base font-bold uppercase tracking-wide text-slate-900">{titulo}</span>
        {desc && <span className="block text-sm text-slate-500">{desc}</span>}
      </span>
    </Link>
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "error" | "ok" | "warn"; children: ReactNode }) {
  const c = { info: "border-sky-200 bg-sky-50 text-sky-900", error: "border-red-200 bg-red-50 text-red-900", ok: "border-emerald-200 bg-emerald-50 text-emerald-900", warn: "border-amber-200 bg-amber-50 text-amber-900" }[tipo];
  return <div className={`rounded-lg border px-4 py-3 text-sm ${c}`} role={tipo === "error" ? "alert" : "status"}>{children}</div>;
}
