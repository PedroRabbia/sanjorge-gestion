"use server";

import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { requerirPermiso } from "@/lib/session";
import {
  cambiarEstadoNotaCredito, cambiarEstadoPendiente, cambiarEstadoQueja,
  crearNotaCredito, crearPendiente, crearQueja, type NotaCreditoEntrada,
} from "@/lib/services/reparto";
import { anularCierre, type CierreEntrada, crearCierre, modificarCierre } from "@/lib/services/cierres";

export async function crearNotaCreditoAction(input: NotaCreditoEntrada) {
  return ejecutar(async () => {
    const u = await requerirPermiso("nc.crear");
    const nc = await crearNotaCredito(u, input);
    revalidatePath("/notas-credito");
    return { id: nc.id, numero: nc.numero };
  });
}

export async function estadoNotaCreditoAction(id: number, version: number, estado: string, comentario: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("nc.revisar");
    await cambiarEstadoNotaCredito(u, id, version, estado, comentario);
    revalidatePath(`/notas-credito/${id}`);
  }, "Estado actualizado.");
}

export async function crearPendienteAction(input: { claveEnvio: string; zonaId: number; clienteId: number; descripcion: string; observaciones: string }) {
  return ejecutar(async () => {
    const u = await requerirPermiso("pendiente.crear");
    const p = await crearPendiente(u, input);
    revalidatePath("/pendientes");
    return { id: p.id, numero: p.numero };
  });
}

export async function estadoPendienteAction(id: number, version: number, estado: string, resolucion: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("pendiente.gestionar");
    await cambiarEstadoPendiente(u, id, version, estado, resolucion);
    revalidatePath("/pendientes");
  }, "Pendiente actualizado.");
}

export async function crearQuejaAction(input: { claveEnvio: string; zonaId: number; clienteId: number; descripcion: string; fechaReclamo: string }) {
  return ejecutar(async () => {
    const u = await requerirPermiso("queja.crear");
    const q = await crearQueja(u, input);
    revalidatePath("/quejas");
    return { id: q.id, numero: q.numero };
  });
}

export async function estadoQuejaAction(id: number, version: number, estado: string, solucion: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("queja.gestionar");
    await cambiarEstadoQueja(u, id, version, estado, solucion);
    revalidatePath(`/quejas/${id}`);
  }, estado === "CERRADA" ? "Queja cerrada." : "Queja actualizada.");
}

export async function crearCierreAction(input: CierreEntrada) {
  return ejecutar(async () => {
    const u = await requerirPermiso("cierre.crear");
    const c = await crearCierre(u, input);
    revalidatePath("/cierres");
    return { id: c.id, numero: c.numero };
  });
}

export async function modificarCierreAction(id: number, version: number, input: Omit<CierreEntrada, "claveEnvio">, motivo: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("cierre.modificar");
    await modificarCierre(u, id, version, input, motivo);
    revalidatePath(`/cierres/${id}`);
    return { id };
  });
}

export async function anularCierreAction(id: number, version: number, motivo: string) {
  return ejecutar(async () => {
    const u = await requerirPermiso("cierre.modificar");
    await anularCierre(u, id, version, motivo);
    revalidatePath(`/cierres/${id}`);
  }, "Cierre anulado.");
}
