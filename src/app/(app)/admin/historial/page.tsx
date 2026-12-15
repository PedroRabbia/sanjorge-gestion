import { Filtros } from "@/components/Filtros";
import { Titulo, Vacio } from "@/components/ui";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fechaHora } from "@/lib/format";
import { type SP, leerParams, opcionesUsuarios } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { rangoFechas } from "@/lib/services/comun";

export const metadata = { title: "Historial de operaciones" };

const ENTIDADES = ["Pedido", "NotaCredito", "Pendiente", "Queja", "CierreReparto", "Usuario", "Cliente", "Producto", "Zona"];

export default async function Page({ searchParams }: { searchParams: SP }) {
  await requerirUsuario("auditoria.ver");
  const f = await leerParams(searchParams);
  const where: Prisma.AuditoriaWhereInput = {};
  if (Number(f.usuarioId)) where.usuarioId = Number(f.usuarioId);
  if (f.estado && ENTIDADES.includes(f.estado)) where.entidad = f.estado;
  if (f.cliente?.trim()) where.accion = { contains: f.cliente.trim().replaceAll(" ", "_"), mode: "insensitive" };
  const r = rangoFechas(f.desde, f.hasta);
  if (r) where.createdAt = r;
  const registros = await prisma.auditoria.findMany({ where, orderBy: { createdAt: "desc" }, take: 500, include: { usuario: { select: { nombre: true } } } });
  return (
    <>
      <Titulo sub="Registro permanente de quién hizo qué y cuándo. No se puede borrar.">Historial de operaciones</Titulo>
      <Filtros valores={f} usuarios={await opcionesUsuarios(["ADMIN", "VENDEDOR", "FACTURACION", "REPARTIDOR"])} estados={ENTIDADES.map((e) => ({ value: e, label: e }))} estadoLabel="Tipo de registro" clienteLabel="Acción" clientePlaceholder="Ej.: cerrada, login" />
      {registros.length === 0 ? <Vacio>Sin registros.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Acción</th><th>Registro</th><th>Detalle</th><th>IP</th></tr></thead>
            <tbody>{registros.map((a) => (
              <tr key={a.id}>
                <td>{fechaHora(a.createdAt)}</td>
                <td>{a.usuario?.nombre ?? "-"}</td>
                <td className="font-medium">{a.accion.replaceAll("_", " ")}</td>
                <td>{a.entidad}{a.entidadId ? ` #${a.entidadId}` : ""}</td>
                <td className="max-w-md whitespace-normal">{a.detalle ? <details><summary className="cursor-pointer text-brand-700">ver</summary><pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-2 text-xs">{JSON.stringify(a.detalle, null, 2)}</pre></details> : "-"}</td>
                <td className="text-xs text-slate-500">{a.ip ?? "-"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
