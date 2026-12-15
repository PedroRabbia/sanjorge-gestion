"use client";

import { useActionState, useEffect, useRef } from "react";
import { Aviso } from "./ui";

type Estado = { ok: boolean; error?: string; mensaje?: string } | undefined;

/** Formulario genérico que llama a una acción del servidor y muestra el resultado. */
export function FormAccion({
  action, children, boton, className = "space-y-3", limpiar = false, botonClase = "btn-primary",
}: {
  action: (p: Estado, fd: FormData) => Promise<Estado>;
  children: React.ReactNode;
  boton: string;
  className?: string;
  limpiar?: boolean;
  botonClase?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && limpiar) ref.current?.reset(); }, [state, limpiar]);
  return (
    <form ref={ref} action={run} className={className}>
      {children}
      <div><button className={botonClase} disabled={pending}>{pending ? "Guardando…" : boton}</button></div>
      {state?.ok && state.mensaje && <Aviso tipo="ok">{state.mensaje}</Aviso>}
      {state?.error && <Aviso tipo="error"><span className="whitespace-pre-line">{state.error}</span></Aviso>}
    </form>
  );
}

export function BotonAccion({ accion, texto, confirmar, clase = "btn-secondary" }: { accion: () => Promise<{ ok: boolean; error?: string; mensaje?: string }>; texto: string; confirmar?: string; clase?: string }) {
  const [state, run, pending] = useActionState(async () => accion(), undefined as Estado);
  return (
    <form action={run} onSubmit={(e) => { if (confirmar && !window.confirm(confirmar)) e.preventDefault(); }} className="inline-flex flex-col gap-2">
      <button className={clase} disabled={pending}>{pending ? "…" : texto}</button>
      {state?.ok && state.mensaje && <Aviso tipo="ok">{state.mensaje}</Aviso>}
      {state?.error && <Aviso tipo="error">{state.error}</Aviso>}
    </form>
  );
}
