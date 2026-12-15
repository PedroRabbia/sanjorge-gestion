import type { EstadoPedido, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { registrarAuditoria } from "../audit";
import { AppError, conflictoConcurrencia, noEncontrado } from "../errors";
import { tienePermiso } from "../permisos";
import { type Actor, claveEnvio, entero, esDuplicado, exigir, rangoFechas, resolverItems, texto, zonaYCliente } from "./comun";

export type PedidoEntrada = {
  claveEnvio: string;
  zonaId: number | string;
  clienteId: number | string;
  observaciones?: string | null;
  items: { codigo: string; cantidad: string | number }[];
};

export async function crearPedido(actor: Actor, input: PedidoEntrada) {
  exigir(actor, "pedido.crear");
  const clave = claveEnvio(input.claveEnvio);
  // Prevención de duplicados: si ya existe un pedido con esta clave, devolverlo.
  const previo = await prisma.pedido.findUnique({ where: { claveEnvio: clave } });
  if (previo) return previo;
  try {
    return await prisma.$transaction(async (tx) => {
      const { zona, cliente } = await zonaYCliente(tx, input.zonaId, input.clienteId);
      const items = await resolverItems(tx, input.items);
      const pedido = await tx.pedido.create({
        data: {
          claveEnvio: clave,
          vendedorId: actor.id,
          zonaId: zona.id,
          clienteId: cliente.id,
          clienteNombre: cliente.nombre,
          clienteCuenta: cliente.numeroCuenta,
          zonaNombre: zona.nombre,
          observaciones: texto(input.observaciones, "Observaciones"),
          items: { create: items.map((it, i) => ({ ...it, orden: i })) },
          eventos: { create: { usuarioId: actor.id, estadoNuevo: "NUEVO", accion: "ENVIADO" } },
        },
      });
      await registrarAuditoria(tx, { usuarioId: actor.id, accion: "PEDIDO_CREADO", entidad: "Pedido", entidadId: pedido.id, detalle: { numero: pedido.numero, cliente: cliente.numeroCuenta, items: items.length } });
      return pedido;
    });
  } catch (e) {
    if (esDuplicado(e)) {
      const p = await prisma.pedido.findUnique({ where: { claveEnvio: clave } });
      if (p) return p;
    }
    throw e;
  }
}

export async function obtenerPedido(actor: Actor, id: number) {
  const pedido = await prisma.pedido.findUnique({
    where: { id },
    include: {
      items: { orderBy: { orden: "asc" } },
      vendedor: { select: { id: true, nombre: true } },
      aceptadoPor: { select: { nombre: true } },
      facturadoPor: { select: { nombre: true } },
      eventos: { orderBy: { createdAt: "asc" }, include: { usuario: { select: { nombre: true } } } },
    },
  });
  if (!pedido) noEncontrado("Pedido");
  if (!tienePermiso(actor.rol, "pedido.verTodos") && pedido.vendedorId !== actor.id) noEncontrado("Pedido");
  return pedido;
}

export function puedeEditarPedido(actor: Actor, p: { vendedorId: number; estado: EstadoPedido }) {
  if (p.estado === "FACTURADO") return false;
  if (tienePermiso(actor.rol, "pedido.editarAceptado")) return true; // Administrador
  return actor.rol === "VENDEDOR" && p.vendedorId === actor.id && (p.estado === "NUEVO" || p.estado === "OBSERVADO");
}

export async function editarPedido(actor: Actor, id: number, version: number, input: Omit<PedidoEntrada, "claveEnvio">) {
  return prisma.$transaction(async (tx) => {
    const p = await tx.pedido.findUnique({ where: { id } });
    if (!p) noEncontrado("Pedido");
    if (!puedeEditarPedido(actor, p)) {
      throw new AppError(
        p.estado === "FACTURADO" ? "El pedido ya fue facturado y no puede modificarse." : "El pedido ya fue aceptado por Facturación. Para modificarlo pedí autorización al administrador.",
        "PERMISO",
      );
    }
    const { zona, cliente } = await zonaYCliente(tx, input.zonaId, input.clienteId);
    const items = await resolverItems(tx, input.items);
    const reenviar = p.estado === "OBSERVADO";
    const r = await tx.pedido.updateMany({
      where: { id, version },
      data: {
        zonaId: zona.id,
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        clienteCuenta: cliente.numeroCuenta,
        zonaNombre: zona.nombre,
        observaciones: texto(input.observaciones, "Observaciones"),
        estado: reenviar ? "NUEVO" : p.estado,
        version: { increment: 1 },
      },
    });
    if (r.count === 0) conflictoConcurrencia();
    const anteriores = await tx.pedidoItem.findMany({ where: { pedidoId: id }, orderBy: { orden: "asc" } });
    await tx.pedidoItem.deleteMany({ where: { pedidoId: id } });
    await tx.pedidoItem.createMany({ data: items.map((it, i) => ({ ...it, orden: i, pedidoId: id })) });
    await tx.pedidoEvento.create({
      data: {
        pedidoId: id,
        usuarioId: actor.id,
        estadoAnterior: p.estado,
        estadoNuevo: reenviar ? "NUEVO" : p.estado,
        accion: reenviar ? "CORREGIDO_Y_REENVIADO" : "MODIFICADO",
      },
    });
    await registrarAuditoria(tx, {
      usuarioId: actor.id,
      accion: "PEDIDO_MODIFICADO",
      entidad: "Pedido",
      entidadId: id,
      detalle: {
        numero: p.numero,
        antes: { cliente: p.clienteCuenta, zona: p.zonaNombre, observaciones: p.observaciones, items: anteriores.map((a) => `${a.codigo} x ${a.cantidad}`) },
        despues: { cliente: cliente.numeroCuenta, zona: zona.nombre, items: items.map((a) => `${a.codigo} x ${a.cantidad}`) },
      },
    });
  });
}

async function cambiarEstado(
  actor: Actor,
  id: number,
  version: number,
  desde: EstadoPedido[],
  hacia: EstadoPedido,
  accion: string,
  extra: Prisma.PedidoUpdateManyMutationInput & { aceptadoPorId?: number; facturadoPorId?: number },
  comentario?: string | null,
) {
  return prisma.$transaction(async (tx) => {
    const p = await tx.pedido.findUnique({ where: { id } });
    if (!p) noEncontrado("Pedido");
    if (!desde.includes(p.estado)) {
      const msg: Record<string, string> = {
        ACEPTADO: "Sólo se pueden aceptar pedidos en estado NUEVO.",
        FACTURADO: "Primero hay que ACEPTAR el pedido; después se marca como FACTURADO.",
        OBSERVADO: "Este pedido no puede observarse en su estado actual.",
      };
      throw new AppError(`${msg[hacia] ?? "Cambio de estado no permitido."} (Estado actual: ${p.estado})`, "CONFLICTO");
    }
    const r = await tx.pedido.updateMany({ where: { id, version, estado: p.estado }, data: { ...extra, estado: hacia, version: { increment: 1 } } });
    if (r.count === 0) conflictoConcurrencia();
    await tx.pedidoEvento.create({ data: { pedidoId: id, usuarioId: actor.id, estadoAnterior: p.estado, estadoNuevo: hacia, accion, comentario: comentario ?? null } });
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: `PEDIDO_${accion}`, entidad: "Pedido", entidadId: id, detalle: { numero: p.numero, de: p.estado, a: hacia, comentario: comentario ?? null } });
  });
}

export async function aceptarPedido(actor: Actor, id: number, version: number) {
  exigir(actor, "pedido.aceptar");
  await cambiarEstado(actor, id, version, ["NUEVO"], "ACEPTADO", "ACEPTADO", { aceptadoPorId: actor.id, aceptadoAt: new Date(), observacionFacturacion: null });
}

export async function facturarPedido(actor: Actor, id: number, version: number, numeroFactura?: string | null) {
  exigir(actor, "pedido.facturar");
  const nf = texto(numeroFactura, "Número de factura", { max: 60 });
  await cambiarEstado(actor, id, version, ["ACEPTADO"], "FACTURADO", "FACTURADO", { facturadoPorId: actor.id, facturadoAt: new Date(), numeroFacturaExterna: nf }, nf ? `Factura externa: ${nf}` : null);
}

export async function observarPedido(actor: Actor, id: number, version: number, comentarioRaw: string) {
  exigir(actor, "pedido.observar");
  const comentario = texto(comentarioRaw, "Observación", { requerido: true, max: 1000 })!;
  await cambiarEstado(actor, id, version, ["NUEVO", "ACEPTADO"], "OBSERVADO", "OBSERVADO", { observacionFacturacion: comentario }, comentario);
}

export type FiltrosPedidos = { estado?: string; zonaId?: string; vendedorId?: string; cliente?: string; desde?: string; hasta?: string; numero?: string };

export async function listarPedidos(actor: Actor, f: FiltrosPedidos, take = 200) {
  const where: Prisma.PedidoWhereInput = {};
  if (!tienePermiso(actor.rol, "pedido.verTodos")) where.vendedorId = actor.id;
  else if (f.vendedorId && Number(f.vendedorId)) where.vendedorId = Number(f.vendedorId);
  if (f.estado && ["NUEVO", "ACEPTADO", "FACTURADO", "OBSERVADO"].includes(f.estado)) where.estado = f.estado as EstadoPedido;
  if (f.zonaId && Number(f.zonaId)) where.zonaId = Number(f.zonaId);
  if (f.numero && Number(f.numero)) where.numero = Number(f.numero);
  if (f.cliente?.trim()) {
    const q = f.cliente.trim();
    where.OR = [{ clienteNombre: { contains: q, mode: "insensitive" } }, { clienteCuenta: { contains: q, mode: "insensitive" } }];
  }
  const rango = rangoFechas(f.desde, f.hasta);
  if (rango) where.createdAt = rango;
  return prisma.pedido.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take,
    include: { vendedor: { select: { nombre: true } }, items: { orderBy: { orden: "asc" } } },
  });
}

export async function contarPedidosPorEstado(actor: Actor) {
  const where: Prisma.PedidoWhereInput = tienePermiso(actor.rol, "pedido.verTodos") ? {} : { vendedorId: actor.id };
  const g = await prisma.pedido.groupBy({ by: ["estado"], where, _count: true });
  const r: Record<EstadoPedido, number> = { NUEVO: 0, ACEPTADO: 0, FACTURADO: 0, OBSERVADO: 0 };
  for (const x of g) r[x.estado] = x._count;
  return r;
}

export { entero };
