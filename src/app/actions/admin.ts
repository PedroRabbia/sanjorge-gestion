"use server";

import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { requerirPermiso } from "@/lib/session";
import {
  type ClienteEntrada, crearUsuario, desbloquearUsuario, editarUsuario, eliminarUsuario,
  guardarCliente, guardarProducto, guardarZona, importarClientes, importarProductos, resetearClave,
} from "@/lib/services/admin";

type Estado = { ok: boolean; error?: string; mensaje?: string } | undefined;
const res = (r: { ok: true; mensaje?: string } | { ok: false; error: string }): Estado => (r.ok ? { ok: true, mensaje: r.mensaje } : { ok: false, error: r.error });
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function crearUsuarioAction(_p: Estado, fd: FormData) {
  return res(await ejecutar(async () => {
    const u = await requerirPermiso("usuarios.gestionar");
    await crearUsuario(u, { username: s(fd, "username"), nombre: s(fd, "nombre"), rol: s(fd, "rol"), clave: s(fd, "clave") });
    revalidatePath("/admin/usuarios");
  }, "Usuario creado. Deberá cambiar la contraseña en su primer ingreso."));
}

export async function editarUsuarioAction(id: number, _p: Estado, fd: FormData) {
  return res(await ejecutar(async () => {
    const u = await requerirPermiso("usuarios.gestionar");
    await editarUsuario(u, id, { nombre: s(fd, "nombre"), rol: s(fd, "rol"), activo: fd.get("activo") === "on" });
    revalidatePath("/admin/usuarios");
  }, "Usuario actualizado."));
}

export async function resetearClaveAction(id: number, _p: Estado, fd: FormData) {
  return res(await ejecutar(async () => {
    const u = await requerirPermiso("usuarios.gestionar");
    await resetearClave(u, id, s(fd, "clave"));
  }, "Contraseña restablecida. El usuario deberá cambiarla al ingresar."));
}

export async function desbloquearUsuarioAction(id: number) {
  return ejecutar(async () => {
    const u = await requerirPermiso("usuarios.gestionar");
    await desbloquearUsuario(u, id);
    revalidatePath(`/admin/usuarios/${id}`);
  }, "Usuario desbloqueado.");
}

export async function eliminarUsuarioAction(id: number) {
  return ejecutar(async () => {
    const u = await requerirPermiso("usuarios.gestionar");
    await eliminarUsuario(u, id);
    revalidatePath("/admin/usuarios");
  }, "Usuario eliminado. Su historial se conserva.");
}

export async function guardarZonaAction(_p: Estado, fd: FormData) {
  return res(await ejecutar(async () => {
    const u = await requerirPermiso("maestros.gestionar");
    const id = Number(fd.get("id")) || null;
    await guardarZona(u, { id, nombre: s(fd, "nombre"), activa: id ? fd.get("activa") === "on" : true });
    revalidatePath("/admin/zonas");
  }, "Zona guardada."));
}

export async function guardarClienteAction(_p: Estado, fd: FormData) {
  return res(await ejecutar(async () => {
    const u = await requerirPermiso("maestros.gestionar");
    const id = Number(fd.get("id")) || null;
    const data: ClienteEntrada = { id, numeroCuenta: s(fd, "numeroCuenta"), nombre: s(fd, "nombre"), zonaId: s(fd, "zonaId"), direccion: s(fd, "direccion"), localidad: s(fd, "localidad"), telefono: s(fd, "telefono"), activo: id ? fd.get("activo") === "on" : true };
    await guardarCliente(u, data);
    revalidatePath("/admin/clientes");
  }, "Cliente guardado."));
}

export async function guardarProductoAction(_p: Estado, fd: FormData) {
  return res(await ejecutar(async () => {
    const u = await requerirPermiso("maestros.gestionar");
    const id = Number(fd.get("id")) || null;
    await guardarProducto(u, { id, codigo: s(fd, "codigo"), nombre: s(fd, "nombre"), unidad: s(fd, "unidad"), activo: id ? fd.get("activo") === "on" : true });
    revalidatePath("/admin/productos");
  }, "Producto guardado."));
}

export async function importarAction(tipo: "clientes" | "productos", _p: Estado, fd: FormData) {
  const r = await ejecutar(async () => {
    const u = await requerirPermiso("maestros.gestionar");
    const out = tipo === "clientes" ? await importarClientes(u, s(fd, "texto")) : await importarProductos(u, s(fd, "texto"));
    revalidatePath(`/admin/${tipo}`);
    return out;
  });
  if (!r.ok) return { ok: false, error: r.error };
  const d = r.data!;
  return { ok: d.errores.length === 0, mensaje: `Importación: ${d.creados} nuevos, ${d.actualizados} actualizados.`, error: d.errores.length ? `${d.creados} nuevos, ${d.actualizados} actualizados. Errores:\n${d.errores.slice(0, 20).join("\n")}` : undefined };
}
