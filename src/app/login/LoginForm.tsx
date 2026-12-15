"use client";

import { useActionState } from "react";
import { loginAction } from "../actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="username">Usuario</label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" required className="input" autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="clave">Contraseña</label>
        <input id="clave" name="clave" type="password" autoComplete="current-password" required className="input" />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{state.error}</p>}
      <button className="btn-primary w-full py-3 text-base" disabled={pending}>{pending ? "Ingresando..." : "Ingresar"}</button>
    </form>
  );
}
