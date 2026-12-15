import type { Rol } from "@prisma/client";
import { prisma } from "./db";

export async function opcionesZonas(soloActivas = true) {
  const zonas = await prisma.zona.findMany({ where: soloActivas ? { activa: true } : {}, orderBy: { nombre: "asc" } });
  return zonas.map((z) => ({ value: z.id, label: z.nombre }));
}

export async function opcionesUsuarios(roles: Rol[]) {
  const us = await prisma.usuario.findMany({ where: { rol: { in: roles }, eliminado: false }, orderBy: { nombre: "asc" } });
  return us.map((u) => ({ value: u.id, label: u.nombre }));
}

export type SP = Promise<Record<string, string | string[] | undefined>>;

export async function leerParams(sp: SP) {
  const p = await sp;
  const r: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(p)) r[k] = Array.isArray(v) ? v[0] : v;
  return r;
}
