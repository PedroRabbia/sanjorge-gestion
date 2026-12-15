import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { usuarioActual } from "@/lib/session";

/** Búsqueda de clientes por nombre o número de cuenta, opcionalmente filtrada por zona. */
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u || u.debeCambiarClave) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  const zonaId = Number(req.nextUrl.searchParams.get("zonaId"));
  const clientes = await prisma.cliente.findMany({
    where: {
      activo: true,
      ...(zonaId ? { zonaId } : {}),
      ...(q ? { OR: [{ nombre: { contains: q, mode: "insensitive" } }, { numeroCuenta: { startsWith: q.toUpperCase() } }] } : {}),
    },
    orderBy: { nombre: "asc" },
    take: 30,
    select: { id: true, nombre: true, numeroCuenta: true, localidad: true, direccion: true, zonaId: true },
  });
  return NextResponse.json(clientes, { headers: { "Cache-Control": "no-store" } });
}
