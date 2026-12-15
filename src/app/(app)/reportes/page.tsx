import Link from "next/link";
import { Filtros } from "@/components/Filtros";
import { Titulo } from "@/components/ui";
import { prisma } from "@/lib/db";
import { fechaSola, haceDiasAR, hoyAR } from "@/lib/format";
import { decimalACentavos, formatCentavos, formatMonto } from "@/lib/money";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Dinero y reportes" };

export default async function Page({ searchParams }: { searchParams: SP }) {
  await requerirUsuario("reportes.ver");
  const f = await leerParams(searchParams);
  if (!f.desde && !f.hasta) { f.desde = haceDiasAR(7); f.hasta = hoyAR(); }
  const fecha = { ...(f.desde ? { gte: new Date(`${f.desde}T00:00:00Z`) } : {}), ...(f.hasta ? { lte: new Date(`${f.hasta}T00:00:00Z`) } : {}) };
  const where: Prisma.CierreRepartoWhereInput = { estado: "CONFIRMADO", fecha, ...(Number(f.zonaId) ? { zonaId: Number(f.zonaId) } : {}), ...(Number(f.usuarioId) ? { repartidorId: Number(f.usuarioId) } : {}) };
  const [agg, gastos, recibos, pedidosPorVendedor] = await Promise.all([
    prisma.cierreReparto.aggregate({ where, _count: true, _sum: { nroCuenta: true, suma: true, descuento: true, nroFinal: true, totalGastos: true, totalRecibos: true } }),
    prisma.gasto.findMany({ where: { cierre: where }, include: { cierre: { include: { repartidor: { select: { nombre: true } } } } }, orderBy: { id: "desc" }, take: 300 }),
    prisma.recibo.findMany({ where: { cierre: where }, include: { cierre: { include: { repartidor: { select: { nombre: true } } } } }, orderBy: { id: "desc" }, take: 300 }),
    prisma.pedido.groupBy({ by: ["vendedorId", "estado"], where: { createdAt: { ...(f.desde ? { gte: new Date(`${f.desde}T00:00:00-03:00`) } : {}), ...(f.hasta ? { lt: new Date(new Date(`${f.hasta}T00:00:00-03:00`).getTime() + 86400_000) } : {}) } }, _count: true }),
  ]);
  const combustible = gastos.filter((g) => g.tipo === "COMBUSTIBLE").reduce((a, g) => a + decimalACentavos(g.importe), 0);
  const otros = gastos.filter((g) => g.tipo === "OTRO").reduce((a, g) => a + decimalACentavos(g.importe), 0);
  const vendedores = new Map((await prisma.usuario.findMany({ where: { id: { in: [...new Set(pedidosPorVendedor.map((p) => p.vendedorId))] } } })).map((u) => [u.id, u.nombre]));
  const porVend = new Map<number, Record<string, number>>();
  for (const p of pedidosPorVendedor) { const r = porVend.get(p.vendedorId) ?? {}; r[p.estado] = p._count; porVend.set(p.vendedorId, r); }
  const qs = new URLSearchParams({ desde: f.desde ?? "", hasta: f.hasta ?? "" }).toString();
  const s = agg._sum;

  return (
    <>
      <Titulo sub="Control de dinero a partir de los cierres de reparto confirmados" acciones={<Link href="/cierres/comparar" className="btn-secondary">Comparar cierres</Link>}>Dinero y reportes</Titulo>
      <Filtros valores={f} zonas={await opcionesZonas(false)} usuarios={await opcionesUsuarios(["REPARTIDOR", "ADMIN"])} usuarioLabel="Repartidor" cliente={false} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi t="Cierres" v={String(agg._count)} />
        <Kpi t="Nro. de cuenta" v={formatMonto(s.nroCuenta ?? 0)} />
        <Kpi t="Suma + descuento" v={formatCentavos(decimalACentavos(s.suma ?? 0) + decimalACentavos(s.descuento ?? 0))} />
        <Kpi t="Nro. final" v={formatMonto(s.nroFinal ?? 0)} fuerte />
        <Kpi t="Recibos cobrados" v={formatMonto(s.totalRecibos ?? 0)} />
        <Kpi t="Gastos totales" v={formatMonto(s.totalGastos ?? 0)} />
        <Kpi t="Combustible" v={formatCentavos(combustible)} />
        <Kpi t="Otros gastos" v={formatCentavos(otros)} />
      </div>
      <div className="card mb-6">
        <h2 className="mb-2 font-semibold">Exportar a Excel (CSV)</h2>
        <div className="flex flex-wrap gap-2">
          {["cierres", "gastos", "recibos", "pedidos"].map((t) => <a key={t} className="btn-secondary" href={`/api/exportar?tipo=${t}&${qs}`}>Descargar {t}</a>)}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 font-semibold">Gastos del período</h2>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm"><tbody>{gastos.map((g) => (
              <tr key={g.id} className="border-b border-slate-100"><td className="py-1.5"><Link href={`/cierres/${g.cierreId}`} className="text-brand-700 hover:underline">{fechaSola(g.cierre.fecha)}</Link></td><td>{g.cierre.zonaNombre}</td><td>{g.cierre.repartidor.nombre}</td><td>{g.tipo === "COMBUSTIBLE" ? "Combustible" : g.descripcion}</td><td className="text-right font-semibold">{formatMonto(g.importe)}</td></tr>
            ))}</tbody></table>
            {gastos.length === 0 && <p className="text-sm text-slate-500">Sin gastos.</p>}
          </div>
        </div>
        <div className="card">
          <h2 className="mb-2 font-semibold">Recibos del período</h2>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm"><tbody>{recibos.map((r) => (
              <tr key={r.id} className="border-b border-slate-100"><td className="py-1.5"><Link href={`/cierres/${r.cierreId}`} className="text-brand-700 hover:underline">{fechaSola(r.cierre.fecha)}</Link></td><td>{r.cierre.repartidor.nombre}</td><td>{r.numeroRecibo ?? "-"}</td><td>{r.clienteNombre}</td><td className="text-right font-semibold">{formatMonto(r.importe)}</td></tr>
            ))}</tbody></table>
            {recibos.length === 0 && <p className="text-sm text-slate-500">Sin recibos.</p>}
          </div>
        </div>
        <div className="card lg:col-span-2">
          <h2 className="mb-2 font-semibold">Pedidos por vendedor en el período</h2>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-1">Vendedor</th><th className="text-right">Nuevos</th><th className="text-right">Aceptados</th><th className="text-right">Observados</th><th className="text-right">Facturados</th><th className="text-right">Total</th></tr></thead>
            <tbody>{[...porVend.entries()].map(([id, r]) => (
              <tr key={id} className="border-b border-slate-100"><td className="py-1.5">{vendedores.get(id)}</td><td className="text-right">{r.NUEVO ?? 0}</td><td className="text-right">{r.ACEPTADO ?? 0}</td><td className="text-right">{r.OBSERVADO ?? 0}</td><td className="text-right">{r.FACTURADO ?? 0}</td><td className="text-right font-semibold">{Object.values(r).reduce((a, b) => a + b, 0)}</td></tr>
            ))}</tbody>
          </table>
          {porVend.size === 0 && <p className="text-sm text-slate-500">Sin pedidos en el período.</p>}
        </div>
      </div>
    </>
  );
}

function Kpi({ t, v, fuerte }: { t: string; v: string; fuerte?: boolean }) {
  return <div className={`card ${fuerte ? "border-brand-300 bg-brand-50" : ""}`}><div className="text-xs font-medium uppercase text-slate-500">{t}</div><div className={`mt-1 text-lg font-bold tabular-nums sm:text-xl ${fuerte ? "text-brand-800" : ""}`}>{v}</div></div>;
}
