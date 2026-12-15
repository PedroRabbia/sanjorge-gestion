import Link from "next/link";
import { Filtros } from "@/components/Filtros";
import { Estado, Titulo, Vacio } from "@/components/ui";
import { fechaHora } from "@/lib/format";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { listarPendientes } from "@/lib/services/reparto";

export const metadata = { title: "Pendientes" };

const ESTADOS = [{ value: "ABIERTOS", label: "Abiertos (sin resolver)" }, { value: "PENDIENTE", label: "Pendiente" }, { value: "EN_PROCESO", label: "En proceso" }, { value: "RESUELTO", label: "Resuelto" }];

export default async function Page({ searchParams }: { searchParams: SP }) {
  await requerirUsuario("pendiente.gestionar");
  const f = await leerParams(searchParams);
  const lista = await listarPendientes(f);
  return (
    <>
      <Titulo sub="Registro de pendientes por zona" acciones={<Link href="/pendientes/nuevo" className="btn-primary">+ Registrar pendiente</Link>}>Pendientes</Titulo>
      <Filtros valores={f} estados={ESTADOS} zonas={await opcionesZonas(false)} usuarios={await opcionesUsuarios(["REPARTIDOR", "ADMIN"])} usuarioLabel="Responsable" />
      {lista.length === 0 ? <Vacio>No hay pendientes con estos filtros.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>N°</th><th>Fecha</th><th>Zona</th><th>Cliente</th><th>Cuenta</th><th>Descripción</th><th>Responsable</th><th>Estado</th></tr></thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/pendientes/${p.id}`} className="font-semibold text-brand-700 hover:underline">{p.numero}</Link></td>
                  <td>{fechaHora(p.fecha)}</td>
                  <td>{p.zona.nombre}</td>
                  <td>{p.clienteNombre}</td>
                  <td className="font-mono">{p.clienteCuenta}</td>
                  <td className="max-w-xs truncate"><Link href={`/pendientes/${p.id}`} className="hover:underline">{p.descripcion}</Link></td>
                  <td>{p.responsable.nombre}</td>
                  <td><Estado estado={p.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
