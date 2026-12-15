import type { Prisma, Rol } from "@prisma/client";
import { AppError } from "../errors";
import { parseCantidad } from "../money";
import { tienePermiso, type Permiso } from "../permisos";

export type Actor = { id: number; rol: Rol };
export type Tx = Prisma.TransactionClient;

export function exigir(actor: Actor, ...permisos: Permiso[]) {
  if (!permisos.some((p) => tienePermiso(actor.rol, p))) throw new AppError("No tenés permiso para realizar esta acción.", "PERMISO");
}

export function texto(v: unknown, campo: string, { requerido = false, max = 1000 } = {}): string | null {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  if (!s) {
    if (requerido) throw new AppError(`El campo "${campo}" es obligatorio.`);
    return null;
  }
  if (s.length > max) throw new AppError(`El campo "${campo}" supera los ${max} caracteres.`);
  return s;
}

export function entero(v: unknown, campo: string): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new AppError(`Seleccioná un valor válido para "${campo}".`);
  return n;
}

export function claveEnvio(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(s)) throw new AppError("Formulario inválido. Recargá la página.");
  return s;
}

/** Verifica zona y cliente (y que el cliente pertenezca a la zona). */
export async function zonaYCliente(tx: Tx, zonaIdRaw: unknown, clienteIdRaw: unknown) {
  const zonaId = entero(zonaIdRaw, "Zona");
  const clienteId = entero(clienteIdRaw, "Cliente");
  const zona = await tx.zona.findUnique({ where: { id: zonaId } });
  if (!zona || !zona.activa) throw new AppError("La zona seleccionada no existe o está inactiva.");
  const cliente = await tx.cliente.findUnique({ where: { id: clienteId } });
  if (!cliente || !cliente.activo) throw new AppError("El cliente seleccionado no existe o está inactivo.");
  if (cliente.zonaId !== zona.id) throw new AppError(`El cliente ${cliente.nombre} no pertenece a la zona ${zona.nombre}.`);
  return { zona, cliente };
}

export type ItemEntrada = { codigo: string; cantidad: string | number };

/** Valida los productos por código, une repetidos y devuelve líneas listas para guardar. */
export async function resolverItems(tx: Tx, items: unknown, { min = 1 } = {}) {
  if (!Array.isArray(items)) throw new AppError("Lista de productos inválida.");
  const lineas = new Map<string, { productoId: number; codigo: string; nombre: string; cantidad: number }>();
  for (const raw of items as ItemEntrada[]) {
    const codigo = String(raw?.codigo ?? "").trim().toUpperCase();
    if (!codigo) continue;
    const cantidad = parseCantidad(raw.cantidad ?? "");
    if (cantidad === null) throw new AppError(`Cantidad inválida para el producto ${codigo}.`);
    const prod = await tx.producto.findUnique({ where: { codigo } });
    if (!prod || !prod.activo) throw new AppError(`El código de producto ${codigo} no existe o está inactivo.`);
    const prev = lineas.get(codigo);
    if (prev) prev.cantidad = Math.round((prev.cantidad + cantidad) * 100) / 100;
    else lineas.set(codigo, { productoId: prod.id, codigo: prod.codigo, nombre: prod.nombre, cantidad });
  }
  if (lineas.size < min) throw new AppError("Agregá al menos un producto.");
  if (lineas.size > 300) throw new AppError("Demasiados productos en una sola nota.");
  return [...lineas.values()];
}

export function rangoFechas(desde?: string | null, hasta?: string | null) {
  const f: { gte?: Date; lt?: Date } = {};
  if (desde && /^\d{4}-\d{2}-\d{2}$/.test(desde)) f.gte = new Date(`${desde}T00:00:00-03:00`);
  if (hasta && /^\d{4}-\d{2}-\d{2}$/.test(hasta)) f.lt = new Date(new Date(`${hasta}T00:00:00-03:00`).getTime() + 86400_000);
  return f.gte || f.lt ? f : undefined;
}

export function esDuplicado(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}
