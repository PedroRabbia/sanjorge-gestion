/** Error de negocio con mensaje apto para mostrar al usuario. */
export class AppError extends Error {
  constructor(message: string, public code: "VALIDACION" | "PERMISO" | "CONFLICTO" | "NO_ENCONTRADO" | "DUPLICADO" = "VALIDACION") {
    super(message);
    this.name = "AppError";
  }
}

export function noEncontrado(que: string): never {
  throw new AppError(`${que} no encontrado.`, "NO_ENCONTRADO");
}

export function conflictoConcurrencia(): never {
  throw new AppError(
    "Otro usuario modificó este registro mientras lo estabas viendo. Recargá la página y volvé a intentar.",
    "CONFLICTO",
  );
}
