import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

type Tx = Prisma.TransactionClient | typeof prisma;

export async function registrarAuditoria(
  tx: Tx,
  data: { usuarioId: number | null; accion: string; entidad: string; entidadId?: string | number | null; detalle?: Prisma.InputJsonValue; ip?: string | null },
) {
  await tx.auditoria.create({
    data: {
      usuarioId: data.usuarioId,
      accion: data.accion,
      entidad: data.entidad,
      entidadId: data.entidadId == null ? null : String(data.entidadId),
      detalle: data.detalle,
      ip: data.ip ?? null,
    },
  });
}
