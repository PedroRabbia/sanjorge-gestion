import { notFound, redirect } from "next/navigation";
import { FormPedido } from "@/components/FormPedido";
import { Titulo } from "@/components/ui";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { obtenerPedido, puedeEditarPedido } from "@/lib/services/pedidos";

export const metadata = { title: "Modificar pedido" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario();
  const id = Number((await params).id);
  let p;
  try { p = await obtenerPedido(u, id); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  if (!puedeEditarPedido(u, p)) redirect(`/pedidos/${id}`);
  const cliente = await prisma.cliente.findUniqueOrThrow({ where: { id: p.clienteId } });
  return (
    <>
      <Titulo sub={p.estado === "OBSERVADO" ? `Observación: ${p.observacionFacturacion ?? ""}` : "Los cambios quedan registrados en el historial."}>Modificar pedido N° {p.numero}</Titulo>
      <FormPedido
        zonas={await opcionesZonas()}
        vendedor={p.vendedor.nombre}
        editar={{
          id: p.id, version: p.version, numero: p.numero, zonaId: p.zonaId,
          cliente: { id: cliente.id, nombre: cliente.nombre, numeroCuenta: cliente.numeroCuenta, localidad: cliente.localidad, direccion: cliente.direccion },
          observaciones: p.observaciones ?? "",
          lineas: p.items.map((i) => ({ codigo: i.codigo, nombre: i.nombre, cantidad: i.cantidad.toString().replace(/\.00$/, "") })),
        }}
      />
    </>
  );
}
