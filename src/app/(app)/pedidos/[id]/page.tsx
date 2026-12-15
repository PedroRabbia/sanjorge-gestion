import Link from "next/link";
import { notFound } from "next/navigation";
import { AccionesPedido } from "@/components/AccionesPedido";
import { Aviso, Dato, Estado, Titulo } from "@/components/ui";
import { AppError } from "@/lib/errors";
import { fechaHora } from "@/lib/format";
import { formatCantidad } from "@/lib/money";
import { type SP, leerParams } from "@/lib/opciones";
import { tienePermiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { obtenerPedido, puedeEditarPedido } from "@/lib/services/pedidos";

export const metadata = { title: "Pedido" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requerirUsuario();
  const sp = await leerParams(searchParams);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  let p;
  try { p = await obtenerPedido(u, id); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  const esFacturacion = tienePermiso(u.rol, "pedido.aceptar");

  return (
    <>
      {sp.enviado && <div className="mb-4"><Aviso tipo="ok">✅ Pedido N° {p.numero} enviado a Sonia Suárez.</Aviso></div>}
      {sp.modificado && <div className="mb-4"><Aviso tipo="ok">Pedido modificado.</Aviso></div>}
      <Titulo
        sub={`Creado el ${fechaHora(p.createdAt)}`}
        acciones={<>
          {puedeEditarPedido(u, p) && <Link href={`/pedidos/${p.id}/editar`} className="btn-secondary">{p.estado === "OBSERVADO" ? "Corregir y reenviar" : "Modificar"}</Link>}
          <Link href={esFacturacion ? "/recibidos" : "/pedidos"} className="btn-secondary">Volver</Link>
        </>}
      >
        Pedido N° {p.numero} <Estado estado={p.estado} />
      </Titulo>

      {p.estado === "OBSERVADO" && p.observacionFacturacion && (
        <div className="mb-4"><Aviso tipo="error"><b>Observación de Facturación:</b> {p.observacionFacturacion}</Aviso></div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Dato label="Vendedor" grande>{p.vendedor.nombre}</Dato>
              <Dato label="Cliente" grande>{p.clienteNombre}</Dato>
              <Dato label="N° de cuenta" grande><span className="font-mono">{p.clienteCuenta}</span></Dato>
              <Dato label="Zona">{p.zonaNombre}</Dato>
              <Dato label="Fecha y hora">{fechaHora(p.createdAt)}</Dato>
              {p.numeroFacturaExterna && <Dato label="Factura externa">{p.numeroFacturaExterna}</Dato>}
            </dl>
            {p.observaciones && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm"><b>Observaciones del vendedor:</b> {p.observaciones}</p>}
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>#</th><th>Código</th><th>Producto</th><th className="text-right">Cantidad</th></tr></thead>
              <tbody>
                {p.items.map((it, i) => (
                  <tr key={it.id}><td className="text-slate-400">{i + 1}</td><td className="font-mono font-semibold">{it.codigo}</td><td className="whitespace-normal">{it.nombre}</td><td className="text-right text-base font-bold">{formatCantidad(it.cantidad)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {esFacturacion && (p.estado === "NUEVO" || p.estado === "ACEPTADO") && (
            <div className="card"><AccionesPedido id={p.id} version={p.version} estado={p.estado} /></div>
          )}
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Historial del pedido</h2>
          <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
            {p.eventos.map((e) => (
              <li key={e.id} className="text-sm">
                <div className="flex items-center gap-2"><Estado estado={e.estadoNuevo} /><span className="text-xs text-slate-500">{fechaHora(e.createdAt)}</span></div>
                <div className="mt-0.5">{e.accion.replaceAll("_", " ").toLowerCase()} por <b>{e.usuario.nombre}</b></div>
                {e.comentario && <div className="mt-0.5 text-slate-600">“{e.comentario}”</div>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}
