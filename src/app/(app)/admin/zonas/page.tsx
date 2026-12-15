import { FormAccion } from "@/components/FormAccion";
import { Titulo } from "@/components/ui";
import { guardarZonaAction } from "@/app/actions/admin";
import { prisma } from "@/lib/db";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Zonas" };

export default async function Page() {
  await requerirUsuario("maestros.gestionar");
  const zonas = await prisma.zona.findMany({ orderBy: { nombre: "asc" }, include: { _count: { select: { clientes: true } } } });
  return (
    <>
      <Titulo sub="Las zonas no se borran: se desactivan para conservar el historial.">Zonas</Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 lg:col-span-2">
          {zonas.map((z) => (
            <div key={z.id} className="card py-3">
              <FormAccion action={guardarZonaAction} boton="Guardar" className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="id" value={z.id} />
                <input name="nombre" defaultValue={z.nombre} className="input w-auto flex-1" required aria-label="Nombre de la zona" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="activa" defaultChecked={z.activa} className="h-4 w-4" /> Activa</label>
                <span className="text-xs text-slate-500">{z._count.clientes} clientes</span>
              </FormAccion>
            </div>
          ))}
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Nueva zona</h2>
          <FormAccion action={guardarZonaAction} boton="Crear zona" limpiar>
            <input name="nombre" className="input" placeholder="Ej.: RÍO TERCERO" required aria-label="Nombre de la nueva zona" />
          </FormAccion>
        </div>
      </div>
    </>
  );
}
