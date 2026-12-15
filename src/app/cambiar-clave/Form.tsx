"use client";

import { useActionState } from "react";
import { cambiarClaveAction } from "../actions/auth";

export function CambiarClaveForm() {
  const [state, action, pending] = useActionState(cambiarClaveAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="actual">Contraseña actual</label>
        <input id="actual" name="actual" type="password" autoComplete="current-password" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="nueva">Nueva contraseña</label>
        <input id="nueva" name="nueva" type="password" autoComplete="new-password" required minLength={8} className="input" />
        <p className="mt-1 text-xs text-slate-500">Mínimo 8 caracteres, con letras y números.</p>
      </div>
      <div>
        <label className="label" htmlFor="repetir">Repetir nueva contraseña</label>
        <input id="repetir" name="repetir" type="password" autoComplete="new-password" required minLength={8} className="input" />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{state.error}</p>}
      <button className="btn-primary w-full py-3" disabled={pending}>{pending ? "Guardando..." : "Cambiar contraseña"}</button>
    </form>
  );
}
