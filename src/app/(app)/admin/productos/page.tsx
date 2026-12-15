import Link from "next/link";
import { FormAccion } from "@/components/FormAccion";
import { Titulo, Vacio } from "@/components/ui";
import { guardarProductoAction, importarAction } from "@/app/actions/admin";
import { prisma } from "@/lib/db";
import { type SP, leerParams } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Productos" };

export default async function Page({ searchParams }: { searchParams: SP }) {
  await requerirUsuario("maestros.gestionar");
  const f = await leerParams(searchParams);
  const q = f.q?.trim();
  const productos = await prisma.producto.findMany({
    where: q ? { OR: [{ nombre: { contains: q, mode: "insensitive" } }, { codigo: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { codigo: "asc" }, take: 500,
  });
  const ed = Number(f.editar) ? await prisma.producto.findUnique({ where: { id: Number(f.editar) } }) : null;
  return (
    <>
      <Titulo sub="Catálogo de productos por código (sin precios: la facturación se hace en el sistema externo).">Productos</Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <form className="card mb-3 flex gap-2">
            <input name="q" defaultValue={q} placeholder="Buscar por código o nombre" className="input flex-1" aria-label="Buscar producto" />
            <button className="btn-primary">Buscar</button>
          </form>
          {productos.length === 0 ? <Vacio>No hay productos. Cargalos a mano o importalos desde Excel.</Vacio> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Código</th><th>Nombre</th><th>Unidad</th><th>Estado</th><th /></tr></thead>
                <tbody>{productos.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono font-semibold">{p.codigo}</td><td className="whitespace-normal">{p.nombre}</td><td>{p.unidad ?? "-"}</td>
                    <td>{p.activo ? "Activo" : <span className="text-red-600">Inactivo</span>}</td>
                    <td><Link href={`?editar=${p.id}`} className="text-brand-700 hover:underline">Editar</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="space-y-4">
          <div className="card" key={ed?.id ?? "nuevo"}>
            <h2 className="mb-3 font-semibold">{ed ? `Editar producto ${ed.codigo}` : "Nuevo producto"}</h2>
            <FormAccion action={guardarProductoAction} boton={ed ? "Guardar cambios" : "Crear producto"} limpiar={!ed}>
              {ed && <input type="hidden" name="id" value={ed.id} />}
              <div><label className="label" htmlFor="codigo">Código</label><input id="codigo" name="codigo" defaultValue={ed?.codigo} className="input font-mono uppercase" required maxLength={30} /></div>
              <div><label className="label" htmlFor="nombre">Nombre</label><input id="nombre" name="nombre" defaultValue={ed?.nombre} className="input" required maxLength={200} /></div>
              <div><label className="label" htmlFor="unidad">Unidad (opcional)</label><input id="unidad" name="unidad" defaultValue={ed?.unidad ?? ""} className="input" placeholder="Ej.: caja x 12" /></div>
              {ed && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="activo" defaultChecked={ed.activo} className="h-4 w-4" /> Activo</label>}
            </FormAccion>
            {ed && <Link href="?" className="mt-2 inline-block text-sm text-slate-500 hover:underline">Cancelar edición</Link>}
          </div>
          <div className="card">
            <h2 className="mb-1 font-semibold">Importar desde Excel</h2>
            <p className="mb-2 text-xs text-slate-500">Pegá columnas en este orden: <b>CÓDIGO · NOMBRE · UNIDAD</b> (unidad opcional). Si el código ya existe se actualiza.</p>
            <FormAccion action={importarAction.bind(null, "productos")} boton="Importar productos">
              <textarea name="texto" rows={6} className="input font-mono text-xs" required aria-label="Datos de productos a importar" />
            </FormAccion>
          </div>
        </div>
      </div>
    </>
  );
}
