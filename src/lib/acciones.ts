import { AppError } from "./errors";

export type Resultado<T = undefined> = { ok: true; data?: T; mensaje?: string } | { ok: false; error: string };

/** Ejecuta una acción y convierte errores en mensajes para el usuario. */
export async function ejecutar<T>(fn: () => Promise<T>, mensaje?: string): Promise<Resultado<T>> {
  try {
    const data = await fn();
    return { ok: true, data, mensaje };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message };
    // redirect() / notFound() de Next.js deben propagarse
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
    console.error(e);
    return { ok: false, error: "Ocurrió un error inesperado. Intentá de nuevo; si persiste, avisá al administrador." };
  }
}
