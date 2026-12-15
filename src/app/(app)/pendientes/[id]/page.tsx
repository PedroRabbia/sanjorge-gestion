import Link from "next/link";
import { notFound } from "next/navigation";
import { CambioEstado } from "@/components/CambioEstado";
import { Aviso, Dato, Estado, Titulo } from "@/components/ui";
import { Historial } from "@/components/Historial";
import { estadoPendienteAction } from "@/app/actions/reparto";
import { prisma } from "@/lib/db";
import { fechaHora } from "@/lib/format";
import { type SP, leerParams } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { ESTADOS_PENDIENTE } from "@/lib/services/reparto";

export const metadata = { title: "Pendiente" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requerirUsuario("pendiente.gestionar");
  const sp = await leerParams(searchParams);
  const id = Number((await params).id);
  const p = Number.isInteger(id) ? await prisma.pendiente.findUnique({ where: { id }, include: { zona: true, responsable: { select: { nombre: true } }, resueltoPor: { select: { nombre: true } } } }) : null;
  if (!p) notFound();
  const historial = await prisma.auditoria.findMany({ where: { entidad: "Pendiente", entidadId: String(id) }, orderBy: { createdAt: "asc" }, include: { usuario: { select: { nombre: true } } } });
  return (
    <>
      {sp.creado && <div className="mb-4"><Aviso tipo="ok">Pendiente registrado con el N° {p.numero}.</Aviso></div>}
      <Titulo acciones={<Link href="/pendientes" className="btn-secondary">Volver</Link>}>Pendiente N° {p.numero} <Estado estado={p.estado} /></Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Dato label="Zona">{p.zona.nombre}</Dato>
            <Dato label="Cliente">{p.clienteNombre}</Dato>
            <Dato label="N° de cuenta"><span className="font-mono">{p.clienteCuenta}</span></Dato>
            <Dato label="Fecha">{fechaHora(p.fecha)}</Dato>
            <Dato label="Responsable">{p.responsable.nombre}</Dato>
            {p.resueltoPor && <Dato label="Resuelto por">{p.resueltoPor.nombre} · {fechaHora(p.resueltoAt)}</Dato>}
          </dl>
          <p className="mt-4 text-sm"><b>Descripción:</b> {p.descripcion}</p>
          {p.observaciones && <p className="mt-2 text-sm"><b>Observaciones:</b> {p.observaciones}</p>}
          {p.resolucion && <p className="mt-2 rounded bg-emerald-50 p-2 text-sm"><b>Resolución:</b> {p.resolucion}</p>}
        </div>
        <div className="space-y-4">
          {(p.estado !== "RESUELTO" || u.rol === "ADMIN") && (
            <div className="card">
              <h2 className="mb-3 font-semibold">Actualizar estado</h2>
              <CambioEstado estados={ESTADOS_PENDIENTE} actual={p.estado} accion={estadoPendienteAction.bind(null, p.id, p.version)} textoLabel="Cómo se resolvió" textoObligatorioPara={["RESUELTO"]} />
            </div>
          )}
          <Historial items={historial} />
        </div>
      </div>
    </>
  );
}
