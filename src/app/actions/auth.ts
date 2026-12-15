"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cambiarClavePropia, cerrarSesion, iniciarSesion } from "@/lib/services/auth";
import { COOKIE_SESION, ipCliente, usuarioActual } from "@/lib/session";
import { AppError } from "@/lib/errors";

export async function loginAction(_prev: { error?: string } | undefined, fd: FormData) {
  const h = await headers();
  try {
    const { token, expiraAt } = await iniciarSesion(String(fd.get("username") ?? ""), String(fd.get("clave") ?? ""), { ip: await ipCliente(), userAgent: h.get("user-agent") });
    (await cookies()).set(COOKIE_SESION, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiraAt,
    });
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    console.error(e);
    return { error: "No se pudo iniciar sesión. Intentá de nuevo." };
  }
  redirect("/");
}

export async function logoutAction() {
  const c = await cookies();
  await cerrarSesion(c.get(COOKIE_SESION)?.value);
  c.delete(COOKIE_SESION);
  redirect("/login");
}

export async function cambiarClaveAction(_prev: { error?: string } | undefined, fd: FormData) {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  const nueva = String(fd.get("nueva") ?? "");
  if (nueva !== String(fd.get("repetir") ?? "")) return { error: "Las contraseñas nuevas no coinciden." };
  try {
    const c = await cookies();
    await cambiarClavePropia(u.id, String(fd.get("actual") ?? ""), nueva, c.get(COOKIE_SESION)?.value);
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    console.error(e);
    return { error: "No se pudo cambiar la contraseña." };
  }
  redirect("/?claveCambiada=1");
}
