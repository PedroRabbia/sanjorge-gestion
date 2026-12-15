import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { obtenerUsuarioPorToken, type UsuarioSesion } from "./services/auth";
import { tienePermiso, type Permiso } from "./permisos";
import { AppError } from "./errors";

export const COOKIE_SESION = "sj_sesion";

export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const c = await cookies();
  return obtenerUsuarioPorToken(c.get(COOKIE_SESION)?.value);
});

/** Para páginas: redirige al login si no hay sesión, o al inicio si no tiene permiso. */
export async function requerirUsuario(...permisos: Permiso[]): Promise<UsuarioSesion> {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  if (u.debeCambiarClave) redirect("/cambiar-clave");
  if (permisos.length && !permisos.some((p) => tienePermiso(u.rol, p))) redirect("/?sinPermiso=1");
  return u;
}

/** Para acciones del servidor: lanza error si no hay permiso. */
export async function requerirPermiso(...permisos: Permiso[]): Promise<UsuarioSesion> {
  const u = await usuarioActual();
  if (!u) throw new AppError("Tu sesión venció. Volvé a ingresar.", "PERMISO");
  if (u.debeCambiarClave) throw new AppError("Tenés que cambiar tu contraseña antes de continuar.", "PERMISO");
  if (permisos.length && !permisos.some((p) => tienePermiso(u.rol, p))) throw new AppError("No tenés permiso para realizar esta acción.", "PERMISO");
  return u;
}

export async function ipCliente(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
}
