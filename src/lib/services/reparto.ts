import type { EstadoNotaCredito, EstadoPendiente, EstadoQueja, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { registrarAuditoria } from "../audit";
import { AppError, conflictoConcurrencia, noEncontrado } from "../errors";
import { tienePermiso } from "../permisos";
import { type Actor, claveEnvio, esDuplicado, exigir, rangoFechas, resolverItems, texto, zonaYCliente } from "./comun";

// ===========================================================================
// NOTAS DE CRÉDITO INTERNAS (solicitudes; NO son comprobantes fiscales)
// ===========================================================================

export const ESTADOS_NC: EstadoNotaCredito[] = ["SOLICITADA", "PENDIENTE_REVISION", "APROBADA", "RECHAZADA", "RESUELTA"];

export type NotaCreditoEntrada = {
  claveEnvio: string;
  zonaId: number | string;
  clienteId: number | string;
  numeroFactura?: string | null;
  motivo: string;
  observaciones?: string | null;
  items: { codigo: string; cantidad: string | number }[];
};

export async function crearNotaCredito(actor: Actor, input: NotaCreditoEntrada) {
  exigir(actor, "nc.crear");
  const clave = claveEnvio(input.claveEnvio);
  const previo = await prisma.notaCredito.findUnique({ where: { claveEnvio: clave } });
  if (previo) return previo;
  try {
    return await prisma.$transaction(async (tx) => {
      const { zona, cliente } = await zonaYCliente(tx, input.zonaId, input.clienteId);
      const items = await resolverItems(tx, input.items);
      const nc = await tx.notaCredito.create({
        data: {
          claveEnvio: clave,
          repartidorId: actor.id,
          zonaId: zona.id,
          clienteId: cliente.id,
          clienteNombre: cliente.nombre,
          clienteCuenta: cliente.numeroCuenta,
          numeroFactura: texto(input.numeroFactura, "Número de factura", { max: 60 }),
          motivo: texto(input.motivo, "Motivo", { requerido: true })!,
          observaciones: texto(input.observaciones, "Observaciones"),
          items: { create: items },
        },
      });
      await registrarAuditoria(tx, { usuarioId: actor.id, accion: "NC_SOLICITADA", entidad: "NotaCredito", entidadId: nc.id, detalle: { numero: nc.numero, cliente: cliente.numeroCuenta } });
      return nc;
    });
  } catch (e) {
    if (esDuplicado(e)) {
      const p = await prisma.notaCredito.findUnique({ where: { claveEnvio: clave } });
      if (p) return p;
    }
    throw e;
  }
}

export async function cambiarEstadoNotaCredito(actor: Actor, id: number, version: number, estado: string, comentario?: string | null) {
  exigir(actor, "nc.revisar");
  if (!ESTADOS_NC.includes(estado as EstadoNotaCredito)) throw new AppError("Estado inválido.");
  const com = texto(comentario, "Comentario");
  if (estado === "RECHAZADA" && !com) throw new AppError("Indicá el motivo del rechazo.");
  await prisma.$transaction(async (tx) => {
    const nc = await tx.notaCredito.findUnique({ where: { id } });
    if (!nc) noEncontrado("Nota de crédito");
    if (nc.estado === "RESUELTA" || nc.estado === "RECHAZADA") throw new AppError("La solicitud ya está cerrada.", "CONFLICTO");
    const r = await tx.notaCredito.updateMany({
      where: { id, version },
      data: { estado: estado as EstadoNotaCredito, comentarioRevision: com ?? nc.comentarioRevision, revisadaPorId: actor.id, revisadaAt: new Date(), version: { increment: 1 } },
    });
    if (r.count === 0) conflictoConcurrencia();
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "NC_ESTADO", entidad: "NotaCredito", entidadId: id, detalle: { numero: nc.numero, de: nc.estado, a: estado, comentario: com } });
  });
}

export async function obtenerNotaCredito(actor: Actor, id: number) {
  const nc = await prisma.notaCredito.findUnique({
    where: { id },
    include: { items: true, repartidor: { select: { nombre: true } }, revisadaPor: { select: { nombre: true } }, zona: true },
  });
  if (!nc) noEncontrado("Nota de crédito");
  if (!tienePermiso(actor.rol, "nc.verTodas") && nc.repartidorId !== actor.id) noEncontrado("Nota de crédito");
  return nc;
}

export async function listarNotasCredito(actor: Actor, f: { estado?: string; zonaId?: string; usuarioId?: string; cliente?: string; desde?: string; hasta?: string }) {
  const where: Prisma.NotaCreditoWhereInput = {};
  if (!tienePermiso(actor.rol, "nc.verTodas")) where.repartidorId = actor.id;
  else if (Number(f.usuarioId)) where.repartidorId = Number(f.usuarioId);
  if (f.estado && ESTADOS_NC.includes(f.estado as EstadoNotaCredito)) where.estado = f.estado as EstadoNotaCredito;
  if (Number(f.zonaId)) where.zonaId = Number(f.zonaId);
  if (f.cliente?.trim()) where.OR = [{ clienteNombre: { contains: f.cliente.trim(), mode: "insensitive" } }, { clienteCuenta: { contains: f.cliente.trim() } }];
  const rango = rangoFechas(f.desde, f.hasta);
  if (rango) where.fecha = rango;
  return prisma.notaCredito.findMany({ where, orderBy: { fecha: "desc" }, take: 300, include: { repartidor: { select: { nombre: true } }, zona: { select: { nombre: true } }, items: true } });
}

// ===========================================================================
// PENDIENTES
// ===========================================================================

export const ESTADOS_PENDIENTE: EstadoPendiente[] = ["PENDIENTE", "EN_PROCESO", "RESUELTO"];

export async function crearPendiente(actor: Actor, input: { claveEnvio: string; zonaId: unknown; clienteId: unknown; descripcion: string; observaciones?: string | null }) {
  exigir(actor, "pendiente.crear");
  const clave = claveEnvio(input.claveEnvio);
  const previo = await prisma.pendiente.findUnique({ where: { claveEnvio: clave } });
  if (previo) return previo;
  return prisma.$transaction(async (tx) => {
    const { zona, cliente } = await zonaYCliente(tx, input.zonaId, input.clienteId);
    const p = await tx.pendiente.create({
      data: {
        claveEnvio: clave,
        zonaId: zona.id,
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        clienteCuenta: cliente.numeroCuenta,
        descripcion: texto(input.descripcion, "Descripción", { requerido: true })!,
        observaciones: texto(input.observaciones, "Observaciones"),
        responsableId: actor.id,
      },
    });
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "PENDIENTE_CREADO", entidad: "Pendiente", entidadId: p.id, detalle: { numero: p.numero, cliente: cliente.numeroCuenta } });
    return p;
  });
}

export async function cambiarEstadoPendiente(actor: Actor, id: number, version: number, estado: string, resolucion?: string | null) {
  exigir(actor, "pendiente.gestionar");
  if (!ESTADOS_PENDIENTE.includes(estado as EstadoPendiente)) throw new AppError("Estado inválido.");
  const res = texto(resolucion, "Resolución");
  if (estado === "RESUELTO" && !res) throw new AppError("Describí cómo se resolvió el pendiente.");
  await prisma.$transaction(async (tx) => {
    const p = await tx.pendiente.findUnique({ where: { id } });
    if (!p) noEncontrado("Pendiente");
    if (p.estado === "RESUELTO" && actor.rol !== "ADMIN") throw new AppError("El pendiente ya está resuelto. Sólo el administrador puede reabrirlo.", "PERMISO");
    const resuelto = estado === "RESUELTO";
    const r = await tx.pendiente.updateMany({
      where: { id, version },
      data: {
        estado: estado as EstadoPendiente,
        resolucion: resuelto ? res : p.resolucion,
        resueltoPorId: resuelto ? actor.id : null,
        resueltoAt: resuelto ? new Date() : null,
        version: { increment: 1 },
      },
    });
    if (r.count === 0) conflictoConcurrencia();
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "PENDIENTE_ESTADO", entidad: "Pendiente", entidadId: id, detalle: { numero: p.numero, de: p.estado, a: estado, resolucion: res } });
  });
}

export async function listarPendientes(f: { estado?: string; zonaId?: string; usuarioId?: string; cliente?: string; desde?: string; hasta?: string }) {
  const where: Prisma.PendienteWhereInput = {};
  if (f.estado === "ABIERTOS") where.estado = { in: ["PENDIENTE", "EN_PROCESO"] };
  else if (f.estado && ESTADOS_PENDIENTE.includes(f.estado as EstadoPendiente)) where.estado = f.estado as EstadoPendiente;
  if (Number(f.zonaId)) where.zonaId = Number(f.zonaId);
  if (Number(f.usuarioId)) where.responsableId = Number(f.usuarioId);
  if (f.cliente?.trim()) where.OR = [{ clienteNombre: { contains: f.cliente.trim(), mode: "insensitive" } }, { clienteCuenta: { contains: f.cliente.trim() } }];
  const rango = rangoFechas(f.desde, f.hasta);
  if (rango) where.fecha = rango;
  return prisma.pendiente.findMany({ where, orderBy: { fecha: "desc" }, take: 300, include: { responsable: { select: { nombre: true } }, resueltoPor: { select: { nombre: true } }, zona: { select: { nombre: true } } } });
}

// ===========================================================================
// QUEJAS Y RECLAMOS
// ===========================================================================

export const ESTADOS_QUEJA: EstadoQueja[] = ["NUEVA", "EN_REVISION", "EN_PROCESO", "CERRADA"];

export async function crearQueja(actor: Actor, input: { claveEnvio: string; zonaId: unknown; clienteId: unknown; descripcion: string; fechaReclamo?: string | null }) {
  exigir(actor, "queja.crear");
  const clave = claveEnvio(input.claveEnvio);
  const previo = await prisma.queja.findUnique({ where: { claveEnvio: clave } });
  if (previo) return previo;
  let fechaReclamo = new Date();
  if (input.fechaReclamo) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fechaReclamo)) throw new AppError("Fecha del reclamo inválida.");
    fechaReclamo = new Date(`${input.fechaReclamo}T12:00:00-03:00`);
    if (fechaReclamo.getTime() > Date.now() + 86400_000) throw new AppError("La fecha del reclamo no puede ser futura.");
  }
  return prisma.$transaction(async (tx) => {
    const { zona, cliente } = await zonaYCliente(tx, input.zonaId, input.clienteId);
    const q = await tx.queja.create({
      data: {
        claveEnvio: clave,
        zonaId: zona.id,
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        clienteCuenta: cliente.numeroCuenta,
        fechaReclamo,
        descripcion: texto(input.descripcion, "Descripción de la queja", { requerido: true })!,
        responsableId: actor.id,
      },
    });
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "QUEJA_CREADA", entidad: "Queja", entidadId: q.id, detalle: { numero: q.numero, cliente: cliente.numeroCuenta } });
    return q;
  });
}

export async function cambiarEstadoQueja(actor: Actor, id: number, version: number, estado: string, solucion?: string | null) {
  exigir(actor, "queja.gestionar");
  if (!ESTADOS_QUEJA.includes(estado as EstadoQueja)) throw new AppError("Estado inválido.");
  const sol = texto(solucion, "Solución aplicada");
  const cerrar = estado === "CERRADA";
  if (cerrar && !sol) throw new AppError("Para cerrar la queja tenés que indicar la solución aplicada.");
  await prisma.$transaction(async (tx) => {
    const q = await tx.queja.findUnique({ where: { id } });
    if (!q) noEncontrado("Queja");
    if (q.estado === "CERRADA" && actor.rol !== "ADMIN") throw new AppError("La queja ya está cerrada. Sólo el administrador puede reabrirla.", "PERMISO");
    const r = await tx.queja.updateMany({
      where: { id, version },
      data: {
        estado: estado as EstadoQueja,
        solucion: cerrar ? sol : q.solucion,
        cerradaPorId: cerrar ? actor.id : null,
        fechaCierre: cerrar ? new Date() : null,
        version: { increment: 1 },
      },
    });
    if (r.count === 0) conflictoConcurrencia();
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: cerrar ? "QUEJA_CERRADA" : "QUEJA_ESTADO", entidad: "Queja", entidadId: id, detalle: { numero: q.numero, de: q.estado, a: estado, solucion: sol } });
  });
}

export async function listarQuejas(f: { estado?: string; zonaId?: string; usuarioId?: string; cliente?: string; desde?: string; hasta?: string }) {
  const where: Prisma.QuejaWhereInput = {};
  if (f.estado === "ABIERTAS") where.estado = { not: "CERRADA" };
  else if (f.estado && ESTADOS_QUEJA.includes(f.estado as EstadoQueja)) where.estado = f.estado as EstadoQueja;
  if (Number(f.zonaId)) where.zonaId = Number(f.zonaId);
  if (Number(f.usuarioId)) where.responsableId = Number(f.usuarioId);
  if (f.cliente?.trim()) where.OR = [{ clienteNombre: { contains: f.cliente.trim(), mode: "insensitive" } }, { clienteCuenta: { contains: f.cliente.trim() } }];
  const rango = rangoFechas(f.desde, f.hasta);
  if (rango) where.fechaReclamo = rango;
  return prisma.queja.findMany({ where, orderBy: { fechaReclamo: "desc" }, take: 300, include: { responsable: { select: { nombre: true } }, cerradaPor: { select: { nombre: true } }, zona: { select: { nombre: true } } } });
}
