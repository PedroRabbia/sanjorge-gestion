import Link from "next/link";
import { Filtros } from "@/components/Filtros";
import { Estado, Titulo, Vacio } from "@/components/ui";
import { fechaHora } from "@/lib/format";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { tienePermiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";
import { listarPedidos } from "@/lib/services/pedidos";

export const metadata = { title: "Pedidos" };

const ESTADOS = [{ value: "NUEVO", label: "Nuevo" }, { value: "ACEPTADO", label: "Aceptado" }, { value: "FACTURADO", label: "Facturado" }, { value: "OBSERVADO", label: "Observado" }];

export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await requerirUsuario("pedido.verPropios", "pedido.verTodos");
  const f = await leerParams(searchParams);
  const todos = tienePermiso(u.rol, "pedido.verTodos");
  const pedidos = await listarPedidos(u, { ...f, vendedorId: f.usuarioId });
  return (
    <>
      <Titulo sub={todos ? "Todos los pedidos" : "Tus notas de pedido y su estado"} acciones={tienePermiso(u.rol, "pedido.crear") && <Link href="/pedidos/nuevo" className="btn-primary">+ Nueva nota de pedido</Link>}>
        {todos ? "Pedidos" : "Mis pedidos"}
      </Titulo>
      <Filtros valores={f} estados={ESTADOS} zonas={await opcionesZonas(false)} usuarios={todos ? await opcionesUsuarios(["VENDEDOR", "ADMIN"]) : undefined} usuarioLabel="Vendedor" />
      {pedidos.length === 0 ? <Vacio>No hay pedidos con estos filtros.</Vacio> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>N°</th><th>Fecha</th>{todos && <th>Vendedor</th>}<th>Zona</th><th>Cliente</th><th>Cuenta</th><th>Prod.</th><th>Estado</th></tr></thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.id}>
                  <td><Link className="font-semibold text-brand-700 hover:underline" href={`/pedidos/${p.id}`}>{p.numero}</Link></td>
                  <td>{fechaHora(p.createdAt)}</td>
                  {todos && <td>{p.vendedor.nombre}</td>}
                  <td>{p.zonaNombre}</td>
                  <td><Link className="hover:underline" href={`/pedidos/${p.id}`}>{p.clienteNombre}</Link></td>
                  <td className="font-mono">{p.clienteCuenta}</td>
                  <td>{p.items.length}</td>
                  <td><Estado estado={p.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-500">Se muestran hasta 200 resultados. Usá los filtros para buscar pedidos anteriores.</p>
    </>
  );
}
