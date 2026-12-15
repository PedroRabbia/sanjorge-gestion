"use server";

import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { requerirPermiso } from "@/lib/session";
import { aceptarPedido, crearPedido, editarPedido, facturarPedido, observarPedido, type PedidoEntrada } from "@/lib/services/pedidos";

export async function crearPedidoAction(input: PedidoEntrada) {
  return ejecutar(async () => {
    const u = await requerirPermiso("pedido.crear");
    const p = await crearPedido(u, input);
    revalidatePath("/pedidos");
    return { id: p.id, numero: p.numero };
  });
}

export async function editarPedidoAction(id: number, version: number, input: Omit<PedidoEntrada, "claveEnvio">) {
  return ejecutar(async () => {
    const u = await requerirPermiso();
    await editarPedido(u, id, version, input);
    revalidatePath(`/pedidos/${id}`);
    return { id };
  });
}

export async function aceptarPedidoAction(id: number, version: number) {
  return ejecutar(async () => {
    const u = await requerirPermiso("pedido.aceptar");
    await aceptarPedido(u, id, version);
    revalidatePath("/recibidos");
  }, "Pedido ACEPTADO.");
}

export async function facturarPedidoAction(id: number, version: number, numeroFactura: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("pedido.facturar");
    await facturarPedido(u, id, version, numeroFactura);
    revalidatePath("/recibidos");
  }, "Pedido marcado como FACTURADO.");
}

export async function observarPedidoAction(id: number, version: number, comentario: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("pedido.observar");
    await observarPedido(u, id, version, comentario);
    revalidatePath("/recibidos");
  }, "Pedido devuelto al vendedor con observación.");
}
