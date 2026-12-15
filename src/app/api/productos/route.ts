import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { usuarioActual } from "@/lib/session";

/** Búsqueda de productos: por código exacto (?codigo=) o por texto (?q=). */
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u || u.debeCambiarClave) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const codigo = (req.nextUrl.searchParams.get("codigo") ?? "").trim().toUpperCase().slice(0, 30);
  if (codigo) {
    const p = await prisma.producto.findFirst({ where: { codigo, activo: true }, select: { id: true, codigo: true, nombre: true, unidad: true } });
    return NextResponse.json(p ? [p] : [], { headers: { "Cache-Control": "no-store" } });
  }
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (!q) return NextResponse.json([]);
  const ps = await prisma.producto.findMany({
    where: { activo: true, OR: [{ codigo: { startsWith: q.toUpperCase() } }, { nombre: { contains: q, mode: "insensitive" } }] },
    orderBy: { codigo: "asc" },
    take: 20,
    select: { id: true, codigo: true, nombre: true, unidad: true },
  });
  return NextResponse.json(ps, { headers: { "Cache-Control": "no-store" } });
}
