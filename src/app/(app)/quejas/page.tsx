import Link from "next/link";
import { Filtros } from "@/components/Filtros";
import { Estado, Titulo, Vacio } from "@/components/ui";
import { fecha, fechaHora } from "@/lib/format";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { listarQuejas } from "@/lib/services/reparto";

export const metadata = { title: "Quejas y reclamos" };

const ESTADOS = [{ value: "ABIERTAS", label: "Abiertas (sin cerrar)" }, { value: "NUEVA", label: "Nueva" }, { value: "EN_REVISION", label: "En revisión" }, { value: "EN_PROCESO", label: "En proceso" }, { value: "CERRADA", label: "Cerrada" }];

export default async function Page({ searchParams }: { searchParams: SP }) {
  await requerirUsuario("queja.gestionar");
  const f = await leerParams(searchParams);
  const lista = await listarQuejas(f);
  return (
    <>
      <Titulo sub="Registrá reclamos y hacé el cierre de queja con la solución aplicada" acciones={<Link href="/quejas/nueva" className="btn-primary">+ Registrar queja</Link>}>Quejas y reclamos</Titulo>
      <Filtros valores={f} estados={ESTADOS} zonas={await opcionesZonas(false)} usuarios={await opcionesUsuarios(["REPARTIDOR", "ADMIN"])} usuarioLabel="Responsable" />
      {lista.length === 0 ? <Vacio>No hay quejas con estos filtros.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>N°</th><th>Fecha reclamo</th><th>Zona</th><th>Cliente</th><th>Cuenta</th><th>Queja</th><th>Responsable</th><th>Estado</th><th>Cierre</th></tr></thead>
            <tbody>
              {lista.map((q) => (
                <tr key={q.id}>
                  <td><Link href={`/quejas/${q.id}`} className="font-semibold text-brand-700 hover:underline">{q.numero}</Link></td>
                  <td>{fecha(q.fechaReclamo)}</td>
                  <td>{q.zona.nombre}</td>
                  <td>{q.clienteNombre}</td>
                  <td className="font-mono">{q.clienteCuenta}</td>
                  <td className="max-w-xs truncate"><Link href={`/quejas/${q.id}`} className="hover:underline">{q.descripcion}</Link></td>
                  <td>{q.responsable.nombre}</td>
                  <td><Estado estado={q.estado} /></td>
                  <td>{q.cerradaPor ? `${q.cerradaPor.nombre} · ${fechaHora(q.fechaCierre)}` : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
