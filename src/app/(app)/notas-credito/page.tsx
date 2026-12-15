import Link from "next/link";
import { Filtros } from "@/components/Filtros";
import { Estado, Titulo, Vacio } from "@/components/ui";
import { fechaHora } from "@/lib/format";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { tienePermiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { listarNotasCredito } from "@/lib/services/reparto";
import { ETIQUETA_ESTADO } from "@/components/ui";

export const metadata = { title: "Notas de crédito internas" };

export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await requerirUsuario("nc.crear", "nc.verTodas");
  const f = await leerParams(searchParams);
  const todas = tienePermiso(u.rol, "nc.verTodas");
  const ncs = await listarNotasCredito(u, f);
  const estados = ["SOLICITADA", "PENDIENTE_REVISION", "APROBADA", "RECHAZADA", "RESUELTA"].map((e) => ({ value: e, label: ETIQUETA_ESTADO[e] }));
  return (
    <>
      <Titulo sub="Solicitudes internas (no son comprobantes fiscales)" acciones={tienePermiso(u.rol, "nc.crear") && <Link href="/notas-credito/nueva" className="btn-primary">+ Nueva nota de crédito</Link>}>
        Notas de crédito internas
      </Titulo>
      <Filtros valores={f} estados={estados} zonas={await opcionesZonas(false)} usuarios={todas ? await opcionesUsuarios(["REPARTIDOR", "ADMIN"]) : undefined} usuarioLabel="Repartidor" />
      {ncs.length === 0 ? <Vacio>No hay notas de crédito con estos filtros.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>N°</th><th>Fecha</th><th>Repartidor</th><th>Zona</th><th>Cliente</th><th>Cuenta</th><th>Factura</th><th>Motivo</th><th>Estado</th></tr></thead>
            <tbody>
              {ncs.map((n) => (
                <tr key={n.id}>
                  <td><Link href={`/notas-credito/${n.id}`} className="font-semibold text-brand-700 hover:underline">{n.numero}</Link></td>
                  <td>{fechaHora(n.fecha)}</td>
                  <td>{n.repartidor.nombre}</td>
                  <td>{n.zona.nombre}</td>
                  <td>{n.clienteNombre}</td>
                  <td className="font-mono">{n.clienteCuenta}</td>
                  <td>{n.numeroFactura ?? "-"}</td>
                  <td className="max-w-xs truncate">{n.motivo}</td>
                  <td><Estado estado={n.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
