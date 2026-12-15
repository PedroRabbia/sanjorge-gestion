import type { Prisma, TipoGasto } from "@prisma/client";
import { prisma } from "../db";
import { registrarAuditoria } from "../audit";
import { AppError, conflictoConcurrencia, noEncontrado } from "../errors";
import { calcularNroFinal, centavosADecimalString, decimalACentavos, parseMontoACentavos } from "../money";
import { tienePermiso } from "../permisos";
import { type Actor, type Tx, claveEnvio, entero, esDuplicado, exigir, texto } from "./comun";

export type GastoEntrada = { tipo: string; descripcion?: string | null; importe: string | number };
export type ReciboEntrada = { numeroRecibo?: string | null; clienteId?: string | number | null; clienteNombre?: string | null; importe: string | number; observaciones?: string | null };

export type CierreEntrada = {
  claveEnvio: string;
  zonaId: number | string;
  fecha: string; // AAAA-MM-DD
  nroCuenta: string | number;
  suma: string | number;
  descuento: string | number;
  observaciones?: string | null;
  gastos: GastoEntrada[];
  recibos: ReciboEntrada[];
  confirmarDuplicado?: boolean;
};

function monto(v: string | number | null | undefined, campo: string, { permitirVacio = false } = {}): number {
  if ((v === "" || v == null) && permitirVacio) return 0;
  const c = parseMontoACentavos(v as string);
  if (c === null) throw new AppError(`Importe inválido en "${campo}". Usá el formato 1.000.000,50`);
  if (c < 0) throw new AppError(`El importe de "${campo}" no puede ser negativo.`);
  if (c > 100_000_000_000_00) throw new AppError(`El importe de "${campo}" es demasiado grande.`);
  return c;
}

function fechaReparto(s: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? "")) throw new AppError("Fecha del reparto inválida.");
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new AppError("Fecha del reparto inválida.");
  const hoyAR = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  if (s > hoyAR) throw new AppError("La fecha del reparto no puede ser futura.");
  return d;
}

/** Valida y calcula todo el cierre. La fórmula NO se toma del cliente: se calcula acá. */
async function prepararCierre(tx: Tx, input: Omit<CierreEntrada, "claveEnvio">) {
  const zonaId = entero(input.zonaId, "Zona");
  const zona = await tx.zona.findUnique({ where: { id: zonaId } });
  if (!zona || !zona.activa) throw new AppError("La zona seleccionada no existe o está inactiva.");
  const fecha = fechaReparto(input.fecha);
  const nroCuenta = monto(input.nroCuenta, "Nro. de cuenta");
  const suma = monto(input.suma, "Suma", { permitirVacio: true });
  const descuento = monto(input.descuento, "Descuento", { permitirVacio: true });
  // NRO. FINAL = NRO. DE CUENTA - SUMA - DESCUENTO
  const nroFinal = calcularNroFinal(nroCuenta, suma, descuento);

  const gastos = (Array.isArray(input.gastos) ? input.gastos : [])
    .filter((g) => String(g?.importe ?? "").trim() !== "" || String(g?.descripcion ?? "").trim() !== "")
    .map((g, i) => {
      const tipo = g.tipo === "COMBUSTIBLE" ? "COMBUSTIBLE" : g.tipo === "OTRO" ? "OTRO" : null;
      if (!tipo) throw new AppError(`Tipo de gasto inválido (gasto ${i + 1}).`);
      const desc = texto(g.descripcion, "Descripción del gasto", { max: 300 });
      if (tipo === "OTRO" && !desc) throw new AppError(`Describí el gasto ${i + 1}.`);
      const imp = monto(g.importe, `Importe del gasto ${i + 1}`);
      if (imp === 0) throw new AppError(`El gasto ${i + 1} tiene importe cero.`);
      return { tipo: tipo as TipoGasto, descripcion: desc ?? "Combustible", importe: imp };
    });

  const recibos = [];
  for (const [i, r] of (Array.isArray(input.recibos) ? input.recibos : []).entries()) {
    if (String(r?.importe ?? "").trim() === "" && !r?.clienteId && !String(r?.clienteNombre ?? "").trim()) continue;
    let clienteId: number | null = null;
    let clienteNombre = texto(r.clienteNombre, "Cliente del recibo", { max: 200 });
    if (r.clienteId && Number(r.clienteId)) {
      const c = await tx.cliente.findUnique({ where: { id: Number(r.clienteId) } });
      if (!c) throw new AppError(`Cliente inválido en el recibo ${i + 1}.`);
      clienteId = c.id;
      clienteNombre = `${c.nombre} (${c.numeroCuenta})`;
    }
    if (!clienteNombre) throw new AppError(`Indicá el cliente del recibo ${i + 1}.`);
    const imp = monto(r.importe, `Importe del recibo ${i + 1}`);
    if (imp === 0) throw new AppError(`El recibo ${i + 1} tiene importe cero.`);
    recibos.push({ numeroRecibo: texto(r.numeroRecibo, "Número de recibo", { max: 60 }), clienteId, clienteNombre, importe: imp, observaciones: texto(r.observaciones, "Observaciones del recibo", { max: 500 }) });
  }
  if (gastos.length > 100 || recibos.length > 300) throw new AppError("Demasiados gastos o recibos en un solo cierre.");

  const totalGastos = gastos.reduce((a, g) => a + g.importe, 0);
  const totalRecibos = recibos.reduce((a, r) => a + r.importe, 0);
  const d = centavosADecimalString;
  return {
    zona,
    fecha,
    data: {
      zonaId: zona.id,
      zonaNombre: zona.nombre,
      fecha,
      nroCuenta: d(nroCuenta),
      suma: d(suma),
      descuento: d(descuento),
      nroFinal: d(nroFinal),
      totalGastos: d(totalGastos),
      totalRecibos: d(totalRecibos),
      observaciones: texto(input.observaciones, "Observaciones", { max: 2000 }),
    },
    gastos: gastos.map((g) => ({ ...g, importe: d(g.importe) })),
    recibos: recibos.map((r) => ({ ...r, importe: d(r.importe) })),
  };
}

export async function crearCierre(actor: Actor, input: CierreEntrada) {
  exigir(actor, "cierre.crear");
  const clave = claveEnvio(input.claveEnvio);
  const previo = await prisma.cierreReparto.findUnique({ where: { claveEnvio: clave } });
  if (previo) return previo;
  try {
    return await prisma.$transaction(async (tx) => {
      const p = await prepararCierre(tx, input);
      const existente = await tx.cierreReparto.findFirst({ where: { repartidorId: actor.id, zonaId: p.zona.id, fecha: p.fecha, estado: "CONFIRMADO" } });
      if (existente && !input.confirmarDuplicado) {
        throw new AppError(
          `Ya cargaste un cierre de ${p.zona.nombre} para esa fecha (Cierre N° ${existente.numero}). Si es un segundo reparto, marcá la casilla "Es otro reparto del mismo día".`,
          "DUPLICADO",
        );
      }
      const c = await tx.cierreReparto.create({
        data: { ...p.data, claveEnvio: clave, repartidorId: actor.id, gastos: { create: p.gastos }, recibos: { create: p.recibos } },
      });
      await registrarAuditoria(tx, {
        usuarioId: actor.id,
        accion: "CIERRE_CREADO",
        entidad: "CierreReparto",
        entidadId: c.id,
        detalle: { numero: c.numero, zona: p.zona.nombre, ...p.data, fecha: input.fecha, gastos: p.gastos.length, recibos: p.recibos.length },
      });
      return c;
    });
  } catch (e) {
    if (esDuplicado(e)) {
      const c = await prisma.cierreReparto.findUnique({ where: { claveEnvio: clave } });
      if (c) return c;
    }
    throw e;
  }
}

/** Sólo el administrador puede corregir un cierre histórico; queda el antes/después en auditoría. */
export async function modificarCierre(actor: Actor, id: number, version: number, input: Omit<CierreEntrada, "claveEnvio">, motivoRaw: string) {
  exigir(actor, "cierre.modificar");
  const motivo = texto(motivoRaw, "Motivo de la modificación", { requerido: true, max: 500 })!;
  await prisma.$transaction(async (tx) => {
    const antes = await tx.cierreReparto.findUnique({ where: { id }, include: { gastos: true, recibos: true } });
    if (!antes) noEncontrado("Cierre");
    if (antes.estado === "ANULADO") throw new AppError("El cierre está anulado y no puede modificarse.");
    const p = await prepararCierre(tx, input);
    const r = await tx.cierreReparto.updateMany({ where: { id, version }, data: { ...p.data, modificadoPorId: actor.id, version: { increment: 1 } } });
    if (r.count === 0) conflictoConcurrencia();
    await tx.gasto.deleteMany({ where: { cierreId: id } });
    await tx.recibo.deleteMany({ where: { cierreId: id } });
    await tx.gasto.createMany({ data: p.gastos.map((g) => ({ ...g, cierreId: id })) });
    await tx.recibo.createMany({ data: p.recibos.map((x) => ({ ...x, cierreId: id })) });
    await registrarAuditoria(tx, {
      usuarioId: actor.id,
      accion: "CIERRE_MODIFICADO",
      entidad: "CierreReparto",
      entidadId: id,
      detalle: JSON.parse(JSON.stringify({ numero: antes.numero, motivo, antes, despues: { ...p.data, gastos: p.gastos, recibos: p.recibos } })),
    });
  });
}

export async function anularCierre(actor: Actor, id: number, version: number, motivoRaw: string) {
  exigir(actor, "cierre.modificar");
  const motivo = texto(motivoRaw, "Motivo de la anulación", { requerido: true, max: 500 })!;
  await prisma.$transaction(async (tx) => {
    const c = await tx.cierreReparto.findUnique({ where: { id } });
    if (!c) noEncontrado("Cierre");
    if (c.estado === "ANULADO") throw new AppError("El cierre ya está anulado.");
    const r = await tx.cierreReparto.updateMany({ where: { id, version }, data: { estado: "ANULADO", motivoAnulacion: motivo, modificadoPorId: actor.id, version: { increment: 1 } } });
    if (r.count === 0) conflictoConcurrencia();
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "CIERRE_ANULADO", entidad: "CierreReparto", entidadId: id, detalle: { numero: c.numero, motivo } });
  });
}

export async function obtenerCierre(actor: Actor, id: number) {
  const c = await prisma.cierreReparto.findUnique({
    where: { id },
    include: { gastos: true, recibos: { orderBy: { id: "asc" } }, repartidor: { select: { id: true, nombre: true } }, modificadoPor: { select: { nombre: true } } },
  });
  if (!c) noEncontrado("Cierre");
  if (!tienePermiso(actor.rol, "cierre.verTodos") && c.repartidorId !== actor.id) noEncontrado("Cierre");
  return c;
}

export type FiltrosCierres = { zonaId?: string; usuarioId?: string; desde?: string; hasta?: string; incluirAnulados?: string };

function whereCierres(actor: Actor, f: FiltrosCierres): Prisma.CierreRepartoWhereInput {
  const where: Prisma.CierreRepartoWhereInput = {};
  if (!tienePermiso(actor.rol, "cierre.verTodos")) where.repartidorId = actor.id;
  else if (Number(f.usuarioId)) where.repartidorId = Number(f.usuarioId);
  if (Number(f.zonaId)) where.zonaId = Number(f.zonaId);
  if (!f.incluirAnulados) where.estado = "CONFIRMADO";
  const fecha: { gte?: Date; lte?: Date } = {};
  if (f.desde && /^\d{4}-\d{2}-\d{2}$/.test(f.desde)) fecha.gte = new Date(`${f.desde}T00:00:00Z`);
  if (f.hasta && /^\d{4}-\d{2}-\d{2}$/.test(f.hasta)) fecha.lte = new Date(`${f.hasta}T00:00:00Z`);
  if (fecha.gte || fecha.lte) where.fecha = fecha;
  return where;
}

export async function listarCierres(actor: Actor, f: FiltrosCierres) {
  return prisma.cierreReparto.findMany({
    where: whereCierres(actor, f),
    orderBy: [{ fecha: "desc" }, { numero: "desc" }],
    take: 500,
    include: { repartidor: { select: { nombre: true } }, _count: { select: { gastos: true, recibos: true } } },
  });
}

export type FilaComparacion = { clave: string; zona: string; repartidor: string; cierres: number; nroCuenta: number; suma: number; descuento: number; nroFinal: number; gastos: number; recibos: number };

/** Totales agrupados por zona, por repartidor o por zona+repartidor (en centavos). */
export async function compararCierres(actor: Actor, f: FiltrosCierres, agrupar: "zona" | "repartidor" | "ambos") {
  exigir(actor, "cierre.comparar");
  const cierres = await prisma.cierreReparto.findMany({ where: whereCierres(actor, { ...f, incluirAnulados: undefined }), include: { repartidor: { select: { nombre: true } } } });
  const filas = new Map<string, FilaComparacion>();
  for (const c of cierres) {
    const clave = agrupar === "zona" ? `z${c.zonaId}` : agrupar === "repartidor" ? `r${c.repartidorId}` : `z${c.zonaId}-r${c.repartidorId}`;
    const fila = filas.get(clave) ?? {
      clave,
      zona: agrupar === "repartidor" ? "Todas" : c.zonaNombre,
      repartidor: agrupar === "zona" ? "Todos" : c.repartidor.nombre,
      cierres: 0, nroCuenta: 0, suma: 0, descuento: 0, nroFinal: 0, gastos: 0, recibos: 0,
    };
    fila.cierres++;
    fila.nroCuenta += decimalACentavos(c.nroCuenta);
    fila.suma += decimalACentavos(c.suma);
    fila.descuento += decimalACentavos(c.descuento);
    fila.nroFinal += decimalACentavos(c.nroFinal);
    fila.gastos += decimalACentavos(c.totalGastos);
    fila.recibos += decimalACentavos(c.totalRecibos);
    filas.set(clave, fila);
  }
  return [...filas.values()].sort((a, b) => a.zona.localeCompare(b.zona) || a.repartidor.localeCompare(b.repartidor));
}
