import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonAccion, FormAccion } from "@/components/FormAccion";
import { Titulo } from "@/components/ui";
import { desbloquearUsuarioAction, editarUsuarioAction, eliminarUsuarioAction, resetearClaveAction } from "@/app/actions/admin";
import { prisma } from "@/lib/db";
import { fechaHora } from "@/lib/format";
import { NOMBRE_ROL } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Usuario" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const yo = await requerirUsuario("usuarios.gestionar");
  const id = Number((await params).id);
  const u = Number.isInteger(id) ? await prisma.usuario.findUnique({ where: { id } }) : null;
  if (!u || u.eliminado) notFound();
  const actividad = await prisma.auditoria.findMany({ where: { usuarioId: id }, orderBy: { createdAt: "desc" }, take: 30 });
  const bloqueado = u.bloqueadoHasta && u.bloqueadoHasta > new Date();
  return (
    <>
      <Titulo sub={`Usuario: ${u.username} · Creado ${fechaHora(u.createdAt)}`} acciones={<Link href="/admin/usuarios" className="btn-secondary">Volver</Link>}>{u.nombre}</Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card">
          <h2 className="mb-3 font-semibold">Datos y permisos</h2>
          <FormAccion action={editarUsuarioAction.bind(null, u.id)} boton="Guardar cambios">
            <div><label className="label" htmlFor="nombre">Nombre</label><input id="nombre" name="nombre" className="input" defaultValue={u.nombre} required /></div>
            <div>
              <label className="label" htmlFor="rol">Rol</label>
              <select id="rol" name="rol" className="input" defaultValue={u.rol}>{Object.entries(NOMBRE_ROL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="activo" defaultChecked={u.activo} className="h-4 w-4" /> Usuario activo (puede ingresar)</label>
          </FormAccion>
        </div>
        <div className="card space-y-4">
          <div>
            <h2 className="mb-3 font-semibold">Restablecer contraseña</h2>
            <FormAccion action={resetearClaveAction.bind(null, u.id)} boton="Restablecer" limpiar>
              <input name="clave" className="input" placeholder="Nueva contraseña provisoria" minLength={8} required autoComplete="off" aria-label="Nueva contraseña provisoria" />
            </FormAccion>
          </div>
          {bloqueado && <div><p className="mb-2 text-sm text-amber-700">Bloqueado por intentos fallidos hasta {fechaHora(u.bloqueadoHasta)}.</p><BotonAccion accion={desbloquearUsuarioAction.bind(null, u.id)} texto="Desbloquear" /></div>}
          {yo.id !== u.id && (
            <div className="border-t pt-4">
              <h2 className="mb-1 font-semibold text-red-700">Eliminar usuario</h2>
              <p className="mb-2 text-xs text-slate-500">El usuario deja de poder ingresar. Sus pedidos, cierres y movimientos se conservan en el historial.</p>
              <BotonAccion accion={eliminarUsuarioAction.bind(null, u.id)} texto="Eliminar usuario" confirmar={`¿Eliminar a ${u.nombre}?`} clase="btn-danger" />
            </div>
          )}
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Actividad reciente</h2>
          <ul className="space-y-1 text-sm">
            {actividad.map((a) => <li key={a.id}><span className="text-xs text-slate-500">{fechaHora(a.createdAt)}</span> · {a.accion.replaceAll("_", " ").toLowerCase()}</li>)}
            {actividad.length === 0 && <li className="text-slate-500">Sin actividad.</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
