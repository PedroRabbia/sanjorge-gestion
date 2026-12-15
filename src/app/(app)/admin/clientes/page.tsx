import Link from "next/link";
import { FormAccion } from "@/components/FormAccion";
import { Titulo, Vacio } from "@/components/ui";
import { guardarClienteAction, importarAction } from "@/app/actions/admin";
import { prisma } from "@/lib/db";
import { type SP, leerParams, opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Clientes" };

export default async function Page({ searchParams }: { searchParams: SP }) {
  await requerirUsuario("maestros.gestionar");
  const f = await leerParams(searchParams);
  const zonas = await opcionesZonas(false);
  const q = f.q?.trim();
  const clientes = await prisma.cliente.findMany({
    where: { ...(Number(f.zonaId) ? { zonaId: Number(f.zonaId) } : {}), ...(q ? { OR: [{ nombre: { contains: q, mode: "insensitive" } }, { numeroCuenta: { contains: q, mode: "insensitive" } }] } : {}) },
    orderBy: { nombre: "asc" }, take: 300, include: { zona: true },
  });
  const ed = Number(f.editar) ? await prisma.cliente.findUnique({ where: { id: Number(f.editar) } }) : null;
  return (
    <>
      <Titulo sub="Cada cliente pertenece a una zona y tiene un número de cuenta único.">Clientes</Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <form className="card mb-3 flex flex-wrap gap-2">
            <input name="q" defaultValue={q} placeholder="Buscar por nombre o cuenta" className="input flex-1" aria-label="Buscar cliente" />
            <select name="zonaId" defaultValue={f.zonaId ?? ""} className="input w-auto" aria-label="Zona"><option value="">Todas las zonas</option>{zonas.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}</select>
            <button className="btn-primary">Buscar</button>
          </form>
          {clientes.length === 0 ? <Vacio>No hay clientes. Cargalos a mano o importalos desde Excel.</Vacio> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Cuenta</th><th>Nombre</th><th>Zona</th><th>Localidad</th><th>Teléfono</th><th>Estado</th><th /></tr></thead>
                <tbody>{clientes.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono">{c.numeroCuenta}</td><td className="font-medium">{c.nombre}</td><td>{c.zona.nombre}</td><td>{c.localidad ?? "-"}</td><td>{c.telefono ?? "-"}</td>
                    <td>{c.activo ? "Activo" : <span className="text-red-600">Inactivo</span>}</td>
                    <td><Link href={`?editar=${c.id}`} className="text-brand-700 hover:underline">Editar</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="space-y-4">
          <div className="card" key={ed?.id ?? "nuevo"}>
            <h2 className="mb-3 font-semibold">{ed ? `Editar cliente ${ed.numeroCuenta}` : "Nuevo cliente"}</h2>
            <FormAccion action={guardarClienteAction} boton={ed ? "Guardar cambios" : "Crear cliente"} limpiar={!ed}>
              {ed && <input type="hidden" name="id" value={ed.id} />}
              <div><label className="label" htmlFor="numeroCuenta">N° de cuenta</label><input id="numeroCuenta" name="numeroCuenta" defaultValue={ed?.numeroCuenta} className="input font-mono" required maxLength={30} /></div>
              <div><label className="label" htmlFor="nombre">Nombre / razón social</label><input id="nombre" name="nombre" defaultValue={ed?.nombre} className="input" required maxLength={150} /></div>
              <div><label className="label" htmlFor="zonaId">Zona</label><select id="zonaId" name="zonaId" defaultValue={ed?.zonaId ?? ""} className="input" required><option value="">Seleccionar…</option>{zonas.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}</select></div>
              <div><label className="label" htmlFor="direccion">Dirección</label><input id="direccion" name="direccion" defaultValue={ed?.direccion ?? ""} className="input" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label" htmlFor="localidad">Localidad</label><input id="localidad" name="localidad" defaultValue={ed?.localidad ?? ""} className="input" /></div>
                <div><label className="label" htmlFor="telefono">Teléfono</label><input id="telefono" name="telefono" defaultValue={ed?.telefono ?? ""} className="input" /></div>
              </div>
              {ed && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="activo" defaultChecked={ed.activo} className="h-4 w-4" /> Activo</label>}
            </FormAccion>
            {ed && <Link href="?" className="mt-2 inline-block text-sm text-slate-500 hover:underline">Cancelar edición</Link>}
          </div>
          <div className="card">
            <h2 className="mb-1 font-semibold">Importar desde Excel</h2>
            <p className="mb-2 text-xs text-slate-500">Copiá las columnas desde Excel y pegalas acá, en este orden: <b>N° CUENTA · NOMBRE · ZONA · DIRECCIÓN · LOCALIDAD · TELÉFONO</b> (las tres últimas opcionales). Si la cuenta ya existe se actualiza; si la zona no existe se crea.</p>
            <FormAccion action={importarAction.bind(null, "clientes")} boton="Importar clientes">
              <textarea name="texto" rows={6} className="input font-mono text-xs" required aria-label="Datos de clientes a importar" />
            </FormAccion>
          </div>
        </div>
      </div>
    </>
  );
}
