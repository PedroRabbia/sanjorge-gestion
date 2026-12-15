import type { Rol } from "@prisma/client";
import { prisma } from "../db";
import { registrarAuditoria } from "../audit";
import { AppError, noEncontrado } from "../errors";
import { hashClave, validarClave } from "../password";
import { type Actor, entero, esDuplicado, exigir, texto } from "./comun";

const ROLES: Rol[] = ["ADMIN", "VENDEDOR", "FACTURACION", "REPARTIDOR"];

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------

function username(v: unknown) {
  const u = String(v ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new AppError("El usuario debe tener entre 3 y 30 caracteres: letras, números, punto, guion.");
  return u;
}

export async function crearUsuario(actor: Actor, input: { username: string; nombre: string; rol: string; clave: string }) {
  exigir(actor, "usuarios.gestionar");
  const u = username(input.username);
  const nombre = texto(input.nombre, "Nombre", { requerido: true, max: 100 })!;
  if (!ROLES.includes(input.rol as Rol)) throw new AppError("Rol inválido.");
  const err = validarClave(input.clave ?? "");
  if (err) throw new AppError(err);
  try {
    const nuevo = await prisma.usuario.create({ data: { username: u, nombre, rol: input.rol as Rol, passwordHash: await hashClave(input.clave), debeCambiarClave: true } });
    await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "USUARIO_CREADO", entidad: "Usuario", entidadId: nuevo.id, detalle: { username: u, nombre, rol: input.rol } });
    return nuevo;
  } catch (e) {
    if (esDuplicado(e)) throw new AppError(`Ya existe el usuario "${u}".`, "DUPLICADO");
    throw e;
  }
}

export async function editarUsuario(actor: Actor, id: number, input: { nombre: string; rol: string; activo: boolean }) {
  exigir(actor, "usuarios.gestionar");
  const u = await prisma.usuario.findUnique({ where: { id } });
  if (!u || u.eliminado) noEncontrado("Usuario");
  if (!ROLES.includes(input.rol as Rol)) throw new AppError("Rol inválido.");
  if (id === actor.id && (input.rol !== "ADMIN" || !input.activo)) throw new AppError("No podés quitarte el rol de administrador ni desactivarte a vos mismo.");
  if (u.rol === "ADMIN" && (input.rol !== "ADMIN" || !input.activo)) await asegurarOtroAdmin(id);
  const nombre = texto(input.nombre, "Nombre", { requerido: true, max: 100 })!;
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id }, data: { nombre, rol: input.rol as Rol, activo: input.activo } });
    if (!input.activo || input.rol !== u.rol) await tx.sesion.deleteMany({ where: { usuarioId: id } });
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "USUARIO_MODIFICADO", entidad: "Usuario", entidadId: id, detalle: { antes: { nombre: u.nombre, rol: u.rol, activo: u.activo }, despues: { nombre, rol: input.rol, activo: input.activo } } });
  });
}

async function asegurarOtroAdmin(exceptoId: number) {
  const n = await prisma.usuario.count({ where: { rol: "ADMIN", activo: true, eliminado: false, NOT: { id: exceptoId } } });
  if (n === 0) throw new AppError("Debe quedar al menos un administrador activo.");
}

export async function resetearClave(actor: Actor, id: number, clave: string) {
  exigir(actor, "usuarios.gestionar");
  const err = validarClave(clave ?? "");
  if (err) throw new AppError(err);
  const u = await prisma.usuario.findUnique({ where: { id } });
  if (!u || u.eliminado) noEncontrado("Usuario");
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id }, data: { passwordHash: await hashClave(clave), debeCambiarClave: true, intentosFallidos: 0, bloqueadoHasta: null } });
    await tx.sesion.deleteMany({ where: { usuarioId: id } });
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "CLAVE_RESETEADA", entidad: "Usuario", entidadId: id, detalle: { username: u.username } });
  });
}

export async function desbloquearUsuario(actor: Actor, id: number) {
  exigir(actor, "usuarios.gestionar");
  await prisma.usuario.update({ where: { id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "USUARIO_DESBLOQUEADO", entidad: "Usuario", entidadId: id });
}

/** "Eliminar" un usuario: se desactiva y se oculta, pero se conserva para el historial. */
export async function eliminarUsuario(actor: Actor, id: number) {
  exigir(actor, "usuarios.gestionar");
  if (id === actor.id) throw new AppError("No podés eliminar tu propio usuario.");
  const u = await prisma.usuario.findUnique({ where: { id } });
  if (!u || u.eliminado) noEncontrado("Usuario");
  if (u.rol === "ADMIN") await asegurarOtroAdmin(id);
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id }, data: { eliminado: true, activo: false } });
    await tx.sesion.deleteMany({ where: { usuarioId: id } });
    await registrarAuditoria(tx, { usuarioId: actor.id, accion: "USUARIO_ELIMINADO", entidad: "Usuario", entidadId: id, detalle: { username: u.username, nombre: u.nombre } });
  });
}

// ---------------------------------------------------------------------------
// Zonas
// ---------------------------------------------------------------------------

export async function guardarZona(actor: Actor, input: { id?: number | null; nombre: string; activa: boolean }) {
  exigir(actor, "maestros.gestionar");
  const nombre = texto(input.nombre, "Nombre de la zona", { requerido: true, max: 80 })!.toUpperCase();
  try {
    if (input.id) {
      const antes = await prisma.zona.findUnique({ where: { id: input.id } });
      if (!antes) noEncontrado("Zona");
      await prisma.zona.update({ where: { id: input.id }, data: { nombre, activa: input.activa } });
      await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "ZONA_MODIFICADA", entidad: "Zona", entidadId: input.id, detalle: { antes: { nombre: antes.nombre, activa: antes.activa }, despues: { nombre, activa: input.activa } } });
    } else {
      const z = await prisma.zona.create({ data: { nombre, activa: true } });
      await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "ZONA_CREADA", entidad: "Zona", entidadId: z.id, detalle: { nombre } });
    }
  } catch (e) {
    if (esDuplicado(e)) throw new AppError(`Ya existe la zona "${nombre}".`, "DUPLICADO");
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

export type ClienteEntrada = { id?: number | null; numeroCuenta: string; nombre: string; zonaId: number | string; direccion?: string | null; localidad?: string | null; telefono?: string | null; activo?: boolean };

export async function guardarCliente(actor: Actor, input: ClienteEntrada) {
  exigir(actor, "maestros.gestionar");
  const data = {
    numeroCuenta: texto(input.numeroCuenta, "Número de cuenta", { requerido: true, max: 30 })!.toUpperCase(),
    nombre: texto(input.nombre, "Nombre", { requerido: true, max: 150 })!,
    zonaId: entero(input.zonaId, "Zona"),
    direccion: texto(input.direccion, "Dirección", { max: 200 }),
    localidad: texto(input.localidad, "Localidad", { max: 100 }),
    telefono: texto(input.telefono, "Teléfono", { max: 50 }),
    activo: input.activo ?? true,
  };
  try {
    if (input.id) {
      const antes = await prisma.cliente.findUnique({ where: { id: input.id } });
      if (!antes) noEncontrado("Cliente");
      await prisma.cliente.update({ where: { id: input.id }, data });
      await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "CLIENTE_MODIFICADO", entidad: "Cliente", entidadId: input.id, detalle: JSON.parse(JSON.stringify({ antes, despues: data })) });
    } else {
      const c = await prisma.cliente.create({ data });
      await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "CLIENTE_CREADO", entidad: "Cliente", entidadId: c.id, detalle: data });
    }
  } catch (e) {
    if (esDuplicado(e)) throw new AppError(`Ya existe un cliente con el número de cuenta ${data.numeroCuenta}.`, "DUPLICADO");
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export async function guardarProducto(actor: Actor, input: { id?: number | null; codigo: string; nombre: string; unidad?: string | null; activo?: boolean }) {
  exigir(actor, "maestros.gestionar");
  const data = {
    codigo: texto(input.codigo, "Código", { requerido: true, max: 30 })!.toUpperCase(),
    nombre: texto(input.nombre, "Nombre", { requerido: true, max: 200 })!,
    unidad: texto(input.unidad, "Unidad", { max: 30 }),
    activo: input.activo ?? true,
  };
  try {
    if (input.id) {
      const antes = await prisma.producto.findUnique({ where: { id: input.id } });
      if (!antes) noEncontrado("Producto");
      await prisma.producto.update({ where: { id: input.id }, data });
      await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "PRODUCTO_MODIFICADO", entidad: "Producto", entidadId: input.id, detalle: JSON.parse(JSON.stringify({ antes, despues: data })) });
    } else {
      const p = await prisma.producto.create({ data });
      await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "PRODUCTO_CREADO", entidad: "Producto", entidadId: p.id, detalle: data });
    }
  } catch (e) {
    if (esDuplicado(e)) throw new AppError(`Ya existe un producto con el código ${data.codigo}.`, "DUPLICADO");
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Importación masiva (pegar desde Excel / CSV)
// ---------------------------------------------------------------------------

/** Separa líneas pegadas desde Excel (tabulador) o CSV (; o ,). */
export function parsearFilas(textoPegado: string): string[][] {
  return textoPegado
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const sep = l.includes("\t") ? "\t" : l.includes(";") ? ";" : ",";
      return l.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, "$1"));
    });
}

/** Formato: CODIGO ; NOMBRE ; [UNIDAD]. Crea o actualiza por código. */
export async function importarProductos(actor: Actor, textoPegado: string) {
  exigir(actor, "maestros.gestionar");
  const filas = parsearFilas(textoPegado);
  let creados = 0, actualizados = 0;
  const errores: string[] = [];
  for (const [i, f] of filas.entries()) {
    const [codigo, nombre, unidad] = f;
    if (i === 0 && /c[oó]digo/i.test(codigo ?? "")) continue; // encabezado
    if (!codigo || !nombre) { errores.push(`Línea ${i + 1}: falta código o nombre.`); continue; }
    const cod = codigo.toUpperCase().slice(0, 30);
    const existe = await prisma.producto.findUnique({ where: { codigo: cod } });
    await prisma.producto.upsert({ where: { codigo: cod }, create: { codigo: cod, nombre: nombre.slice(0, 200), unidad: unidad || null }, update: { nombre: nombre.slice(0, 200), unidad: unidad || null } });
    if (existe) actualizados++; else creados++;
  }
  await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "PRODUCTOS_IMPORTADOS", entidad: "Producto", detalle: { creados, actualizados, errores: errores.length } });
  return { creados, actualizados, errores };
}

/** Formato: NRO_CUENTA ; NOMBRE ; ZONA ; [DIRECCIÓN] ; [LOCALIDAD] ; [TELÉFONO]. La zona se crea si no existe. */
export async function importarClientes(actor: Actor, textoPegado: string) {
  exigir(actor, "maestros.gestionar");
  const filas = parsearFilas(textoPegado);
  let creados = 0, actualizados = 0;
  const errores: string[] = [];
  const zonas = new Map((await prisma.zona.findMany()).map((z) => [z.nombre, z.id]));
  for (const [i, f] of filas.entries()) {
    const [cuenta, nombre, zonaNombre, direccion, localidad, telefono] = f;
    if (i === 0 && /cuenta/i.test(cuenta ?? "")) continue;
    if (!cuenta || !nombre || !zonaNombre) { errores.push(`Línea ${i + 1}: falta número de cuenta, nombre o zona.`); continue; }
    const zn = zonaNombre.toUpperCase().slice(0, 80);
    let zonaId = zonas.get(zn);
    if (!zonaId) {
      zonaId = (await prisma.zona.create({ data: { nombre: zn } })).id;
      zonas.set(zn, zonaId);
    }
    const nc = cuenta.toUpperCase().slice(0, 30);
    const data = { nombre: nombre.slice(0, 150), zonaId, direccion: direccion || null, localidad: localidad || null, telefono: telefono || null };
    const existe = await prisma.cliente.findUnique({ where: { numeroCuenta: nc } });
    await prisma.cliente.upsert({ where: { numeroCuenta: nc }, create: { numeroCuenta: nc, ...data }, update: data });
    if (existe) actualizados++; else creados++;
  }
  await registrarAuditoria(prisma, { usuarioId: actor.id, accion: "CLIENTES_IMPORTADOS", entidad: "Cliente", detalle: { creados, actualizados, errores: errores.length } });
  return { creados, actualizados, errores };
}
