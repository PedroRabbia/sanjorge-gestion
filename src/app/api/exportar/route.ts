import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { registrarAuditoria } from "@/lib/audit";
import { fechaHora, fechaSola } from "@/lib/format";
import { tienePermiso } from "@/lib/permisos";
import { usuarioActual } from "@/lib/session";

function csv(filas: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    // Evita inyección de fórmulas al abrir en Excel.
    const seguro = /^[=+\-@]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
    return /[";\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
  };
  return "﻿" + filas.map((f) => f.map(esc).join(";")).join("\r\n");
}

const num = (d: { toString(): string }) => d.toString().replace(".", ",");

/** Exportación a CSV (Excel) para administración. */
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u || u.debeCambiarClave || !tienePermiso(u.rol, "reportes.ver")) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const tipo = sp.get("tipo");
  const desde = sp.get("desde") ?? "";
  const hasta = sp.get("hasta") ?? "";
  const okF = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const fDate = { ...(okF(desde) ? { gte: new Date(`${desde}T00:00:00Z`) } : {}), ...(okF(hasta) ? { lte: new Date(`${hasta}T00:00:00Z`) } : {}) };
  const fTs = { ...(okF(desde) ? { gte: new Date(`${desde}T00:00:00-03:00`) } : {}), ...(okF(hasta) ? { lt: new Date(new Date(`${hasta}T00:00:00-03:00`).getTime() + 86400_000) } : {}) };
  let filas: (string | number | null)[][] = [];

  if (tipo === "cierres") {
    const cs = await prisma.cierreReparto.findMany({ where: { fecha: fDate }, orderBy: [{ fecha: "asc" }, { numero: "asc" }], include: { repartidor: true } });
    filas = [["N°", "Fecha", "Zona", "Repartidor", "Nro. cuenta", "Suma", "Descuento", "Nro. final", "Gastos", "Recibos", "Estado", "Observaciones"],
      ...cs.map((c) => [c.numero, fechaSola(c.fecha), c.zonaNombre, c.repartidor.nombre, num(c.nroCuenta), num(c.suma), num(c.descuento), num(c.nroFinal), num(c.totalGastos), num(c.totalRecibos), c.estado, c.observaciones])];
  } else if (tipo === "gastos") {
    const gs = await prisma.gasto.findMany({ where: { cierre: { fecha: fDate, estado: "CONFIRMADO" } }, include: { cierre: { include: { repartidor: true } } }, orderBy: { cierreId: "asc" } });
    filas = [["Cierre N°", "Fecha", "Zona", "Repartidor", "Tipo", "Descripción", "Importe"], ...gs.map((g) => [g.cierre.numero, fechaSola(g.cierre.fecha), g.cierre.zonaNombre, g.cierre.repartidor.nombre, g.tipo, g.descripcion, num(g.importe)])];
  } else if (tipo === "recibos") {
    const rs = await prisma.recibo.findMany({ where: { cierre: { fecha: fDate, estado: "CONFIRMADO" } }, include: { cierre: { include: { repartidor: true } } }, orderBy: { cierreId: "asc" } });
    filas = [["Cierre N°", "Fecha", "Zona", "Repartidor", "N° recibo", "Cliente", "Importe", "Observaciones"], ...rs.map((r) => [r.cierre.numero, fechaSola(r.cierre.fecha), r.cierre.zonaNombre, r.cierre.repartidor.nombre, r.numeroRecibo, r.clienteNombre, num(r.importe), r.observaciones])];
  } else if (tipo === "pedidos") {
    const ps = await prisma.pedido.findMany({ where: { createdAt: fTs }, orderBy: { numero: "asc" }, include: { vendedor: true, items: { orderBy: { orden: "asc" } } } });
    filas = [["Pedido N°", "Fecha", "Vendedor", "Zona", "Cliente", "Cuenta", "Estado", "Código", "Producto", "Cantidad"], ...ps.flatMap((p) => p.items.map((i) => [p.numero, fechaHora(p.createdAt), p.vendedor.nombre, p.zonaNombre, p.clienteNombre, p.clienteCuenta, p.estado, i.codigo, i.nombre, num(i.cantidad)]))];
  } else {
    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  }
  await registrarAuditoria(prisma, { usuarioId: u.id, accion: "EXPORTACION", entidad: "Reporte", detalle: { tipo, desde, hasta, filas: filas.length - 1 } });
  return new NextResponse(csv(filas), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tipo}_${desde || "inicio"}_${hasta || "hoy"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
