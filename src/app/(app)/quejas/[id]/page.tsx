import Link from "next/link";
import { notFound } from "next/navigation";
import { CambioEstado } from "@/components/CambioEstado";
import { Historial } from "@/components/Historial";
import { Aviso, Dato, Estado, Titulo } from "@/components/ui";
import { estadoQuejaAction } from "@/app/actions/reparto";
import { prisma } from "@/lib/db";
import { fecha, fechaHora } from "@/lib/format";
import { type SP, leerParams } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { ESTADOS_QUEJA } from "@/lib/services/reparto";

export const metadata = { title: "Queja" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requerirUsuario("queja.gestionar");
  const sp = await leerParams(searchParams);
  const id = Number((await params).id);
  const q = Number.isInteger(id) ? await prisma.queja.findUnique({ where: { id }, include: { zona: true, responsable: { select: { nombre: true } }, cerradaPor: { select: { nombre: true } } } }) : null;
  if (!q) notFound();
  const historial = await prisma.auditoria.findMany({ where: { entidad: "Queja", entidadId: String(id) }, orderBy: { createdAt: "asc" }, include: { usuario: { select: { nombre: true } } } });
  return (
    <>
      {sp.creado && <div className="mb-4"><Aviso tipo="ok">Queja registrada con el N° {q.numero}.</Aviso></div>}
      <Titulo acciones={<Link href="/quejas" className="btn-secondary">Volver</Link>}>Queja N° {q.numero} <Estado estado={q.estado} /></Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Dato label="Zona">{q.zona.nombre}</Dato>
            <Dato label="Cliente">{q.clienteNombre}</Dato>
            <Dato label="N° de cuenta"><span className="font-mono">{q.clienteCuenta}</span></Dato>
            <Dato label="Fecha del reclamo">{fecha(q.fechaReclamo)}</Dato>
            <Dato label="Responsable">{q.responsable.nombre}</Dato>
            <Dato label="Fecha de cierre">{q.fechaCierre ? fechaHora(q.fechaCierre) : "-"}</Dato>
          </dl>
          <p className="mt-4 text-sm"><b>Descripción de la queja:</b> {q.descripcion}</p>
          {q.estado === "CERRADA" && (
            <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm">
              <b>Solución aplicada:</b> {q.solucion}<br />
              <span className="text-emerald-800">Cerrada por <b>{q.cerradaPor?.nombre}</b> el {fechaHora(q.fechaCierre)}</span>
            </div>
          )}
        </div>
        <div className="space-y-4">
          {(q.estado !== "CERRADA" || u.rol === "ADMIN") && (
            <div className="card">
              <h2 className="mb-1 font-semibold">{q.estado === "CERRADA" ? "Reabrir queja" : "Seguimiento / cierre de queja"}</h2>
              <p className="mb-3 text-xs text-slate-500">Para cerrar, elegí “Cerrada” y escribí la solución aplicada.</p>
              <CambioEstado estados={ESTADOS_QUEJA} actual={q.estado} accion={estadoQuejaAction.bind(null, q.id, q.version)} textoLabel="Solución aplicada" textoObligatorioPara={["CERRADA"]} />
            </div>
          )}
          <Historial items={historial} />
        </div>
      </div>
    </>
  );
}
