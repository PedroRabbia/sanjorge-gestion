import Link from "next/link";
import { Filtros } from "@/components/Filtros";
import { Estado, Titulo, Vacio } from "@/components/ui";
import { fechaSola } from "@/lib/format";
import { decimalACentavos, formatCentavos, formatMonto } from "@/lib/money";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { tienePermiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { listarCierres } from "@/lib/services/cierres";

export const metadata = { title: "Cierres de reparto" };

export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await requerirUsuario("cierre.crear", "cierre.verTodos");
  const f = await leerParams(searchParams);
  const todos = tienePermiso(u.rol, "cierre.verTodos");
  const cierres = await listarCierres(u, f);
  const conf = cierres.filter((c) => c.estado === "CONFIRMADO");
  const tot = (k: "nroCuenta" | "suma" | "descuento" | "nroFinal" | "totalGastos" | "totalRecibos") => formatCentavos(conf.reduce((a, c) => a + decimalACentavos(c[k]), 0));
  return (
    <>
      <Titulo
        sub={todos ? "Todos los cierres. Se puede consultar cualquier cierre anterior." : "Tus cierres anteriores"}
        acciones={<>
          {tienePermiso(u.rol, "cierre.comparar") && <Link href="/cierres/comparar" className="btn-secondary">Comparar</Link>}
          {tienePermiso(u.rol, "cierre.crear") && <Link href="/cierres/nuevo" className="btn-primary">+ Hacer cierre</Link>}
        </>}
      >
        {todos ? "Cierres de reparto" : "Mis cierres"}
      </Titulo>
      <Filtros valores={f} zonas={await opcionesZonas(false)} usuarios={todos ? await opcionesUsuarios(["REPARTIDOR", "ADMIN"]) : undefined} usuarioLabel="Repartidor" cliente={false}
        extra={todos ? <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" name="incluirAnulados" value="1" defaultChecked={!!f.incluirAnulados} className="h-4 w-4" /> Incluir anulados</label> : undefined} />
      {cierres.length === 0 ? <Vacio>No hay cierres con estos filtros.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>N°</th><th>Fecha</th><th>Zona</th>{todos && <th>Repartidor</th>}<th className="text-right">Nro. cuenta</th><th className="text-right">Suma</th><th className="text-right">Descuento</th><th className="text-right">Nro. final</th><th className="text-right">Gastos</th><th className="text-right">Recibos</th><th>Estado</th></tr></thead>
            <tbody>
              {cierres.map((c) => (
                <tr key={c.id} className={c.estado === "ANULADO" ? "opacity-50" : ""}>
                  <td><Link href={`/cierres/${c.id}`} className="font-semibold text-brand-700 hover:underline">{c.numero}</Link></td>
                  <td>{fechaSola(c.fecha)}</td>
                  <td>{c.zonaNombre}</td>
                  {todos && <td>{c.repartidor.nombre}</td>}
                  <td className="text-right tabular-nums">{formatMonto(c.nroCuenta)}</td>
                  <td className="text-right tabular-nums">{formatMonto(c.suma)}</td>
                  <td className="text-right tabular-nums">{formatMonto(c.descuento)}</td>
                  <td className="text-right font-bold tabular-nums">{formatMonto(c.nroFinal)}</td>
                  <td className="text-right tabular-nums">{formatMonto(c.totalGastos)}</td>
                  <td className="text-right tabular-nums">{formatMonto(c.totalRecibos)}</td>
                  <td><Estado estado={c.estado} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 font-semibold">
              <tr><td colSpan={todos ? 4 : 3} className="px-3 py-2.5">Totales ({conf.length} confirmados)</td><td className="px-3 text-right">{tot("nroCuenta")}</td><td className="px-3 text-right">{tot("suma")}</td><td className="px-3 text-right">{tot("descuento")}</td><td className="px-3 text-right">{tot("nroFinal")}</td><td className="px-3 text-right">{tot("totalGastos")}</td><td className="px-3 text-right">{tot("totalRecibos")}</td><td /></tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}
