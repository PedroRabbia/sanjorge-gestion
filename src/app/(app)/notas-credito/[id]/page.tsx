import Link from "next/link";
import { notFound } from "next/navigation";
import { CambioEstado } from "@/components/CambioEstado";
import { Aviso, Dato, Estado, Titulo } from "@/components/ui";
import { estadoNotaCreditoAction } from "@/app/actions/reparto";
import { AppError } from "@/lib/errors";
import { fechaHora } from "@/lib/format";
import { formatCantidad } from "@/lib/money";
import { type SP, leerParams } from "@/lib/opciones";
import { tienePermiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { ESTADOS_NC, obtenerNotaCredito } from "@/lib/services/reparto";

export const metadata = { title: "Nota de crédito interna" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requerirUsuario();
  const sp = await leerParams(searchParams);
  let nc;
  try { nc = await obtenerNotaCredito(u, Number((await params).id)); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  const cerrada = nc.estado === "RESUELTA" || nc.estado === "RECHAZADA";
  return (
    <>
      {sp.creada && <div className="mb-4"><Aviso tipo="ok">Solicitud registrada con el N° {nc.numero}.</Aviso></div>}
      <Titulo sub="Solicitud interna — no es un comprobante fiscal" acciones={<Link href="/notas-credito" className="btn-secondary">Volver</Link>}>
        Nota de crédito interna N° {nc.numero} <Estado estado={nc.estado} />
      </Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Dato label="Repartidor responsable">{nc.repartidor.nombre}</Dato>
              <Dato label="Fecha">{fechaHora(nc.fecha)}</Dato>
              <Dato label="Zona">{nc.zona.nombre}</Dato>
              <Dato label="Cliente">{nc.clienteNombre}</Dato>
              <Dato label="N° de cuenta"><span className="font-mono">{nc.clienteCuenta}</span></Dato>
              <Dato label="N° de factura">{nc.numeroFactura}</Dato>
            </dl>
            <div className="mt-4 space-y-2 text-sm">
              <p><b>Motivo:</b> {nc.motivo}</p>
              {nc.observaciones && <p><b>Observaciones:</b> {nc.observaciones}</p>}
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Código</th><th>Producto</th><th className="text-right">Cantidad</th></tr></thead>
              <tbody>{nc.items.map((i) => <tr key={i.id}><td className="font-mono">{i.codigo}</td><td className="whitespace-normal">{i.nombre}</td><td className="text-right font-semibold">{formatCantidad(i.cantidad)}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold">Revisión</h2>
          {nc.revisadaPor ? <p className="text-sm">Última revisión: <b>{nc.revisadaPor.nombre}</b> · {fechaHora(nc.revisadaAt)}</p> : <p className="text-sm text-slate-500">Todavía no fue revisada.</p>}
          {nc.comentarioRevision && <p className="rounded bg-slate-50 p-2 text-sm">“{nc.comentarioRevision}”</p>}
          {tienePermiso(u.rol, "nc.revisar") && !cerrada && (
            <CambioEstado estados={ESTADOS_NC} actual={nc.estado} accion={estadoNotaCreditoAction.bind(null, nc.id, nc.version)} textoLabel="Comentario de la revisión" textoObligatorioPara={["RECHAZADA"]} />
          )}
        </div>
      </div>
    </>
  );
}
