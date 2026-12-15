const tz = "America/Argentina/Buenos_Aires";

export function fechaHora(d: Date | string | null | undefined) {
  if (!d) return "-";
  return new Date(d).toLocaleString("es-AR", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fecha(d: Date | string | null | undefined) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("es-AR", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Para columnas @db.Date (sin hora): se muestran en UTC para no correr el día. */
export function fechaSola(d: Date | string | null | undefined) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("es-AR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function hoyAR() {
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
}

export function haceDiasAR(dias: number) {
  return new Date(Date.now() - 3 * 3600_000 - dias * 86400_000).toISOString().slice(0, 10);
}
