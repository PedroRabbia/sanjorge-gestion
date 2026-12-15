import bcrypt from "bcryptjs";

export const REGLAS_CLAVE = "Mínimo 8 caracteres, con al menos una letra y un número.";

export function validarClave(clave: string): string | null {
  if (clave.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (clave.length > 128) return "La contraseña es demasiado larga.";
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(clave) || !/\d/.test(clave)) return "La contraseña debe tener letras y números.";
  return null;
}

export function hashClave(clave: string) {
  return bcrypt.hash(clave, 12);
}

export function verificarClave(clave: string, hash: string) {
  return bcrypt.compare(clave, hash);
}

let dummy: Promise<string> | null = null;
/** Hash ficticio para igualar tiempos cuando el usuario no existe. */
export function hashFicticio() {
  dummy ??= hashClave("clave-ficticia-0");
  return dummy;
}
