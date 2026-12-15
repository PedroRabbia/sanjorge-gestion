import Link from "next/link";
import { AccionesPedido } from "@/components/AccionesPedido";
import { Filtros } from "@/components/Filtros";
import { Estado, Titulo, Vacio } from "@/components/ui";
import { fechaHora } from "@/lib/format";
import { formatCantidad } from "@/lib/money";
import { type SP, leerParams, opcionesUsuarios, opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { contarPedidosPorEstado, listarPedidos } from "@/lib/services/pedidos";

export const metadata = { title: "Pedidos recibidos" };

const PESTANAS = [
  { estado: "NUEVO", label: "Nuevos", desc: "Recién enviados" },
  { estado: "ACEPTADO", label: "Aceptados", desc: "Pendientes de facturar" },
  { estado: "OBSERVADO", label: "Observados", desc: "Devueltos al vendedor" },
  { estado: "FACTURADO", label: "Facturados", desc: "Terminados" },
] as const;

export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await requerirUsuario("pedido.aceptar");
  const f = await leerParams(searchParams);
  const estado = PESTANAS.some((p) => p.estado === f.estado) ? f.estado! : "NUEVO";
  const [conteo, pedidos, zonas, vendedores] = await Promise.all([
    contarPedidosPorEstado(u),
    listarPedidos(u, { ...f, estado, vendedorId: f.usuarioId }, estado === "FACTURADO" ? 100 : 300),
    opcionesZonas(false),
    opcionesUsuarios(["VENDEDOR", "ADMIN"]),
  ]);
  // Los pendientes se atienden en orden de llegada.
  if (estado !== "FACTURADO") pedidos.reverse();
  const qs = (e: string) => { const p = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Record<string, string>, estado: e }); return `?${p}`; };

  return (
    <>
      <Titulo sub="Pedidos enviados por los vendedores. ACEPTAR y FACTURADO son pasos separados.">Pedidos recibidos</Titulo>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PESTANAS.map((p) => (
          <Link key={p.estado} href={qs(p.estado)} className={`rounded-xl border p-3 text-center transition ${estado === p.estado ? "border-brand-500 bg-brand-600 text-white shadow" : "border-slate-200 bg-white hover:border-brand-300"}`}>
            <div className="text-2xl font-bold">{conteo[p.estado]}</div>
            <div className="text-sm font-semibold">{p.label}</div>
            <div className={`text-xs ${estado === p.estado ? "text-brand-100" : "text-slate-500"}`}>{p.desc}</div>
          </Link>
        ))}
      </div>
      <Filtros valores={f} zonas={zonas} usuarios={vendedores} usuarioLabel="Vendedor" extra={<input type="hidden" name="estado" value={estado} />} />
      {pedidos.length === 0 ? <Vacio>No hay pedidos en este estado.</Vacio> : (
        <div className="space-y-4">
          {pedidos.map((p) => (
            <article key={p.id} className="card">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/pedidos/${p.id}`} className="text-lg font-bold text-brand-700 hover:underline">Pedido N° {p.numero}</Link>
                  <div className="text-sm text-slate-500">{fechaHora(p.createdAt)} · Vendedor: <b className="text-slate-800">{p.vendedor.nombre}</b></div>
                </div>
                <Estado estado={p.estado} />
              </div>
              <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-3">
                <div><span className="text-slate-500">Cliente:</span> <b>{p.clienteNombre}</b></div>
                <div><span className="text-slate-500">Código de cliente:</span> <b className="font-mono">{p.clienteCuenta}</b></div>
                <div><span className="text-slate-500">Zona:</span> <b>{p.zonaNombre}</b></div>
              </div>
              <table className="mb-3 w-full text-sm">
                <thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-1 pr-2">Código</th><th className="py-1 pr-2">Producto</th><th className="py-1 text-right">Cant.</th></tr></thead>
                <tbody>
                  {p.items.map((it) => (
                    <tr key={it.id} className="border-b border-slate-100 last:border-0"><td className="py-1.5 pr-2 font-mono font-semibold">{it.codigo}</td><td className="py-1.5 pr-2">{it.nombre}</td><td className="py-1.5 text-right font-bold">{formatCantidad(it.cantidad)}</td></tr>
                  ))}
                </tbody>
              </table>
              {p.observaciones && <p className="mb-3 rounded bg-amber-50 p-2 text-sm"><b>Obs. vendedor:</b> {p.observaciones}</p>}
              {p.estado === "OBSERVADO" && p.observacionFacturacion && <p className="mb-3 rounded bg-red-50 p-2 text-sm text-red-800"><b>Tu observación:</b> {p.observacionFacturacion}</p>}
              {p.estado === "FACTURADO" && <p className="text-sm text-slate-500">Facturado el {fechaHora(p.facturadoAt)}{p.numeroFacturaExterna ? ` · Factura ${p.numeroFacturaExterna}` : ""}</p>}
              <AccionesPedido id={p.id} version={p.version} estado={p.estado} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
