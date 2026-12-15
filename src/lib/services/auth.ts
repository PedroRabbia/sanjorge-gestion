import { createHash, randomBytes } from "node:crypto";
import type { Rol } from "@prisma/client";
import { prisma } from "../db";
import { registrarAuditoria } from "../audit";
import { hashClave, hashFicticio, validarClave, verificarClave } from "../password";
import { AppError } from "../errors";

export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

export type UsuarioSesion = { id: number; nombre: string; username: string; rol: Rol; debeCambiarClave: boolean };

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function horasSesion() {
  const h = Number(process.env.SESSION_HOURS ?? 12);
  return Number.isFinite(h) && h > 0 ? h : 12;
}

/** Valida credenciales y crea la sesión. Devuelve el token (para la cookie). */
export async function iniciarSesion(usernameRaw: string, clave: string, meta: { ip?: string | null; userAgent?: string | null } = {}) {
  const username = usernameRaw.trim().toLowerCase();
  const generico = new AppError("Usuario o contraseña incorrectos.", "PERMISO");
  if (!username || !clave) throw generico;

  const usuario = await prisma.usuario.findUnique({ where: { username } });
  if (!usuario || usuario.eliminado) {
    // Igualar el tiempo de respuesta para no revelar si el usuario existe.
    await verificarClave(clave, await hashFicticio());
    await registrarAuditoria(prisma, { usuarioId: null, accion: "LOGIN_FALLIDO", entidad: "Usuario", detalle: { username }, ip: meta.ip });
    throw generico;
  }
  if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > new Date()) {
    throw new AppError(`Usuario bloqueado temporalmente por intentos fallidos. Probá de nuevo en ${MINUTOS_BLOQUEO} minutos o pedile al administrador que lo desbloquee.`, "PERMISO");
  }
  if (!usuario.activo) throw new AppError("Tu usuario está desactivado. Consultá con el administrador.", "PERMISO");

  const ok = await verificarClave(clave, usuario.passwordHash);
  if (!ok) {
    const intentos = usuario.intentosFallidos + 1;
    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        intentosFallidos: intentos >= MAX_INTENTOS ? 0 : intentos,
        bloqueadoHasta: intentos >= MAX_INTENTOS ? new Date(Date.now() + MINUTOS_BLOQUEO * 60_000) : null,
      },
    });
    await registrarAuditoria(prisma, { usuarioId: usuario.id, accion: intentos >= MAX_INTENTOS ? "USUARIO_BLOQUEADO" : "LOGIN_FALLIDO", entidad: "Usuario", entidadId: usuario.id, ip: meta.ip });
    throw generico;
  }

  const token = randomBytes(32).toString("base64url");
  const expiraAt = new Date(Date.now() + horasSesion() * 3600_000);
  await prisma.$transaction(async (tx) => {
    await tx.sesion.create({ data: { id: hashToken(token), usuarioId: usuario.id, expiraAt, ip: meta.ip ?? null, userAgent: meta.userAgent?.slice(0, 300) ?? null } });
    await tx.usuario.update({ where: { id: usuario.id }, data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoIngreso: new Date() } });
    await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "LOGIN", entidad: "Usuario", entidadId: usuario.id, ip: meta.ip });
  });
  // Limpieza ocasional de sesiones vencidas.
  await prisma.sesion.deleteMany({ where: { expiraAt: { lt: new Date() } } });
  return { token, expiraAt };
}

export async function obtenerUsuarioPorToken(token: string | undefined | null): Promise<UsuarioSesion | null> {
  if (!token) return null;
  const sesion = await prisma.sesion.findUnique({ where: { id: hashToken(token) }, include: { usuario: true } });
  if (!sesion || sesion.expiraAt < new Date()) return null;
  const u = sesion.usuario;
  if (!u.activo || u.eliminado) return null;
  return { id: u.id, nombre: u.nombre, username: u.username, rol: u.rol, debeCambiarClave: u.debeCambiarClave };
}

export async function cerrarSesion(token: string | undefined | null) {
  if (!token) return;
  const s = await prisma.sesion.findUnique({ where: { id: hashToken(token) } });
  if (s) {
    await prisma.sesion.delete({ where: { id: s.id } });
    await registrarAuditoria(prisma, { usuarioId: s.usuarioId, accion: "LOGOUT", entidad: "Usuario", entidadId: s.usuarioId });
  }
}

export async function cambiarClavePropia(usuarioId: number, actual: string, nueva: string, tokenActual?: string | null) {
  const u = await prisma.usuario.findUnique({ where: { id: usuarioId } });
  if (!u) throw new AppError("Usuario inexistente.");
  if (!(await verificarClave(actual, u.passwordHash))) throw new AppError("La contraseña actual no es correcta.");
  const err = validarClave(nueva);
  if (err) throw new AppError(err);
  if (actual === nueva) throw new AppError("La nueva contraseña debe ser distinta de la actual.");
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id: usuarioId }, data: { passwordHash: await hashClave(nueva), debeCambiarClave: false } });
    // Cierra las demás sesiones abiertas del usuario.
    await tx.sesion.deleteMany({ where: { usuarioId, NOT: tokenActual ? { id: hashToken(tokenActual) } : undefined } });
    await registrarAuditoria(tx, { usuarioId, accion: "CAMBIO_CLAVE", entidad: "Usuario", entidadId: usuarioId });
  });
}
