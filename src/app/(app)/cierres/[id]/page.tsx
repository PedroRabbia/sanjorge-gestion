import Link from "next/link";
import { notFound } from "next/navigation";
import { AnularCierre } from "@/components/AnularCierre";
import { Historial } from "@/components/Historial";
import { Aviso, Dato, Estado, Titulo } from "@/components/ui";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { fechaHora, fechaSola } from "@/lib/format";
import { formatMonto } from "@/lib/money";
import { type SP, leerParams } from "@/lib/opciones";
import { tienePermiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { obtenerCierre } from "@/lib/services/cierres";

export const metadata = { title: "Cierre de reparto" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requerirUsuario();
  const sp = await leerParams(searchParams);
  let c;
  try { c = await obtenerCierre(u, Number((await params).id)); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  const admin = tienePermiso(u.rol, "cierre.modificar");
  const historial = admin ? await prisma.auditoria.findMany({ where: { entidad: "CierreReparto", entidadId: String(c.id) }, orderBy: { createdAt: "asc" }, include: { usuario: { select: { nombre: true } } } }) : [];
  const gastos = c.gastos;
  const recibos = c.recibos;

  return (
    <>
      {sp.creado && <div className="mb-4"><Aviso tipo="ok">✅ Cierre N° {c.numero} guardado.</Aviso></div>}
      {sp.modificado && <div className="mb-4"><Aviso tipo="ok">Cierre modificado. El cambio quedó registrado en el historial.</Aviso></div>}
      {c.estado === "ANULADO" && <div className="mb-4"><Aviso tipo="error"><b>Cierre anulado.</b> Motivo: {c.motivoAnulacion}</Aviso></div>}
      <Titulo
        sub={`Repartidor: ${c.repartidor.nombre} · Fecha del reparto: ${fechaSola(c.fecha)} · Registrado: ${fechaHora(c.createdAt)}${c.modificadoPor ? ` · Última corrección: ${c.modificadoPor.nombre}` : ""}`}
        acciones={<>
          {admin && c.estado === "CONFIRMADO" && <><Link href={`/cierres/${c.id}/editar`} className="btn-secondary">Corregir (admin)</Link><AnularCierre id={c.id} version={c.version} /></>}
          <Link href="/cierres" className="btn-secondary">Volver</Link>
        </>}
      >
        Cierre de reparto – {c.zonaNombre} <span className="text-base font-normal text-slate-500">N° {c.numero}</span> <Estado estado={c.estado} />
      </Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card">
          <dl className="space-y-3">
            <Dato label="Nro. de cuenta" grande>{formatMonto(c.nroCuenta)}</Dato>
            <Dato label="Suma" grande>{formatMonto(c.suma)}</Dato>
            <Dato label="Descuento" grande>{formatMonto(c.descuento)}</Dato>
            <div className="rounded-lg bg-brand-700 p-3 text-white">
              <div className="text-xs font-semibold uppercase">Nro. final</div>
              <div className="text-2xl font-black">{formatMonto(c.nroFinal)}</div>
              <div className="text-xs text-brand-100">= Nro. de cuenta − Suma − Descuento</div>
            </div>
          </dl>
          {c.observaciones && <p className="mt-3 text-sm"><b>Observaciones:</b> {c.observaciones}</p>}
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="card">
            <h2 className="mb-2 font-semibold">Gastos <span className="font-normal text-slate-500">· Total {formatMonto(c.totalGastos)}</span></h2>
            {gastos.length === 0 ? <p className="text-sm text-slate-500">Sin gastos.</p> : (
              <table className="w-full text-sm"><tbody>{gastos.map((g) => <tr key={g.id} className="border-b border-slate-100 last:border-0"><td className="py-1.5">{g.tipo === "COMBUSTIBLE" ? "Combustible" : "Otro"}</td><td className="py-1.5">{g.descripcion}</td><td className="py-1.5 text-right font-semibold">{formatMonto(g.importe)}</td></tr>)}</tbody></table>
            )}
          </div>
          <div className="card">
            <h2 className="mb-2 font-semibold">Recibos <span className="font-normal text-slate-500">· Total cobrado {formatMonto(c.totalRecibos)}</span></h2>
            {recibos.length === 0 ? <p className="text-sm text-slate-500">Sin recibos.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-1">N° recibo</th><th>Cliente</th><th>Obs.</th><th className="text-right">Importe</th></tr></thead>
                <tbody>{recibos.map((r) => <tr key={r.id} className="border-b border-slate-100 last:border-0"><td className="py-1.5">{r.numeroRecibo ?? "-"}</td><td>{r.clienteNombre}</td><td className="text-slate-500">{r.observaciones}</td><td className="text-right font-semibold">{formatMonto(r.importe)}</td></tr>)}</tbody>
              </table>
            )}
          </div>
          {admin && <Historial items={historial} />}
        </div>
      </div>
    </>
  );
}
