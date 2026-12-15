import { Filtros } from "@/components/Filtros";
import { Titulo, Vacio } from "@/components/ui";
import { haceDiasAR, hoyAR } from "@/lib/format";
import { formatCentavos } from "@/lib/money";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { compararCierres } from "@/lib/services/cierres";

export const metadata = { title: "Comparar cierres" };

export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await requerirUsuario("cierre.comparar");
  const f = await leerParams(searchParams);
  if (!f.desde && !f.hasta) { f.desde = haceDiasAR(30); f.hasta = hoyAR(); }
  const agrupar = (["zona", "repartidor", "ambos"].includes(f.agrupar ?? "") ? f.agrupar : "ambos") as "zona" | "repartidor" | "ambos";
  const filas = await compararCierres(u, f, agrupar);
  const max = Math.max(1, ...filas.map((x) => Math.abs(x.nroFinal)));
  const total = filas.reduce((a, x) => ({ cierres: a.cierres + x.cierres, nroCuenta: a.nroCuenta + x.nroCuenta, suma: a.suma + x.suma, descuento: a.descuento + x.descuento, nroFinal: a.nroFinal + x.nroFinal, gastos: a.gastos + x.gastos, recibos: a.recibos + x.recibos }), { cierres: 0, nroCuenta: 0, suma: 0, descuento: 0, nroFinal: 0, gastos: 0, recibos: 0 });
  return (
    <>
      <Titulo sub="Totales de cierres confirmados por zona y repartidor en el período">Comparar cierres</Titulo>
      <Filtros valores={f} zonas={await opcionesZonas(false)} usuarios={await opcionesUsuarios(["REPARTIDOR", "ADMIN"])} usuarioLabel="Repartidor" cliente={false}
        extra={<div><label className="label" htmlFor="agrupar">Agrupar por</label><select id="agrupar" name="agrupar" defaultValue={agrupar} className="input"><option value="ambos">Zona y repartidor</option><option value="zona">Zona</option><option value="repartidor">Repartidor</option></select></div>} />
      {filas.length === 0 ? <Vacio>No hay cierres en el período.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Zona</th><th>Repartidor</th><th className="text-right">Cierres</th><th className="text-right">Nro. cuenta</th><th className="text-right">Suma</th><th className="text-right">Descuento</th><th className="text-right">Nro. final</th><th className="w-40" /><th className="text-right">Gastos</th><th className="text-right">Recibos</th></tr></thead>
            <tbody>
              {filas.map((x) => (
                <tr key={x.clave}>
                  <td className="font-medium">{x.zona}</td><td>{x.repartidor}</td><td className="text-right">{x.cierres}</td>
                  <td className="text-right tabular-nums">{formatCentavos(x.nroCuenta)}</td><td className="text-right tabular-nums">{formatCentavos(x.suma)}</td><td className="text-right tabular-nums">{formatCentavos(x.descuento)}</td>
                  <td className="text-right font-bold tabular-nums">{formatCentavos(x.nroFinal)}</td>
                  <td><div className="h-2.5 rounded-full bg-slate-100"><div className="h-2.5 rounded-full bg-brand-500" style={{ width: `${Math.max(2, (Math.abs(x.nroFinal) / max) * 100)}%` }} /></div></td>
                  <td className="text-right tabular-nums">{formatCentavos(x.gastos)}</td><td className="text-right tabular-nums">{formatCentavos(x.recibos)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 font-semibold">
              <tr><td className="px-3 py-2.5" colSpan={2}>Total</td><td className="px-3 text-right">{total.cierres}</td><td className="px-3 text-right">{formatCentavos(total.nroCuenta)}</td><td className="px-3 text-right">{formatCentavos(total.suma)}</td><td className="px-3 text-right">{formatCentavos(total.descuento)}</td><td className="px-3 text-right">{formatCentavos(total.nroFinal)}</td><td /><td className="px-3 text-right">{formatCentavos(total.gastos)}</td><td className="px-3 text-right">{formatCentavos(total.recibos)}</td></tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}
