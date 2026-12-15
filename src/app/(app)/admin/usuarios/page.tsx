import Link from "next/link";
import { FormAccion } from "@/components/FormAccion";
import { Titulo } from "@/components/ui";
import { crearUsuarioAction } from "@/app/actions/admin";
import { prisma } from "@/lib/db";
import { fechaHora } from "@/lib/format";
import { NOMBRE_ROL } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Usuarios" };

export default async function Page() {
  await requerirUsuario("usuarios.gestionar");
  const usuarios = await prisma.usuario.findMany({ where: { eliminado: false }, orderBy: [{ rol: "asc" }, { nombre: "asc" }] });
  return (
    <>
      <Titulo sub="Cada empleado tiene su propia cuenta. No se comparten usuarios.">Usuarios y permisos</Titulo>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="table-wrap lg:col-span-2">
          <table className="table">
            <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Último ingreso</th></tr></thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td><Link href={`/admin/usuarios/${u.id}`} className="font-semibold text-brand-700 hover:underline">{u.nombre}</Link></td>
                  <td className="font-mono">{u.username}</td>
                  <td>{NOMBRE_ROL[u.rol]}</td>
                  <td>
                    {!u.activo ? <span className="text-red-600">Inactivo</span> : u.bloqueadoHasta && u.bloqueadoHasta > new Date() ? <span className="text-amber-600">Bloqueado</span> : <span className="text-emerald-600">Activo</span>}
                    {u.debeCambiarClave && <span className="ml-1 text-xs text-slate-500">(clave provisoria)</span>}
                  </td>
                  <td>{fechaHora(u.ultimoIngreso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Nuevo usuario</h2>
          <FormAccion action={crearUsuarioAction} boton="Crear usuario" limpiar>
            <div><label className="label" htmlFor="nombre">Nombre y apellido</label><input id="nombre" name="nombre" className="input" required maxLength={100} /></div>
            <div><label className="label" htmlFor="username">Usuario (para ingresar)</label><input id="username" name="username" className="input" required pattern="[A-Za-z0-9._\-]{3,30}" autoCapitalize="none" placeholder="ej.: juan.perez" /></div>
            <div>
              <label className="label" htmlFor="rol">Rol</label>
              <select id="rol" name="rol" className="input" required defaultValue="VENDEDOR">
                {Object.entries(NOMBRE_ROL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="clave">Contraseña provisoria</label><input id="clave" name="clave" type="text" className="input" required minLength={8} autoComplete="off" /><p className="mt-1 text-xs text-slate-500">Mín. 8 caracteres con letras y números. Se le pedirá cambiarla al ingresar.</p></div>
          </FormAccion>
        </div>
      </div>
    </>
  );
}
