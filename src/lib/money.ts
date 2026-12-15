/**
 * Manejo de importes en centavos (enteros) para evitar errores de redondeo.
 * Formato argentino: "1.000.000,50".
 */

/** Convierte un texto ingresado por el usuario a centavos. Devuelve null si es inválido. */
export function parseMontoACentavos(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  let s = input.trim().replace(/\$/g, "").replace(/\s/g, "");
  if (s === "") return null;
  let negativo = false;
  if (s.startsWith("-")) {
    negativo = true;
    s = s.slice(1);
  }
  if (s.includes(",")) {
    // Coma decimal: los puntos son separadores de miles.
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(s)) return null;
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.000.000" => miles
    s = s.replace(/\./g, "");
  } else if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    return null;
  }
  const [ent, dec = ""] = s.split(".");
  const centavos = Number(ent) * 100 + Number((dec + "00").slice(0, 2));
  if (!Number.isSafeInteger(centavos)) return null;
  return negativo ? -centavos : centavos;
}

export function centavosADecimalString(c: number): string {
  const neg = c < 0;
  const abs = Math.abs(c);
  return `${neg ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Decimal de Prisma / string / number -> centavos */
export function decimalACentavos(d: { toString(): string } | string | number): number {
  const s = typeof d === "number" ? d.toFixed(2) : d.toString();
  const neg = s.startsWith("-");
  const [ent, dec = ""] = s.replace("-", "").split(".");
  const c = Number(ent) * 100 + Number((dec + "00").slice(0, 2));
  return neg ? -c : c;
}

const fmt = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2 });

export function formatCentavos(c: number): string {
  return fmt.format(c / 100);
}

export function formatMonto(d: { toString(): string } | string | number | null | undefined): string {
  if (d === null || d === undefined) return "-";
  return formatCentavos(decimalACentavos(d));
}

/**
 * FÓRMULA ORIGINAL DEL CIERRE DE REPARTO — NO MODIFICAR SIN AUTORIZACIÓN.
 *   NRO. FINAL = NRO. DE CUENTA - SUMA - DESCUENTO
 * Todos los valores en centavos.
 */
export function calcularNroFinal(nroCuenta: number, suma: number, descuento: number): number {
  return nroCuenta - suma - descuento;
}

/** Cantidades: acepta "10", "2,5", "2.5" */
export function parseCantidad(input: string | number): number | null {
  if (typeof input === "number") return Number.isFinite(input) && input > 0 ? Math.round(input * 100) / 100 : null;
  const s = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 1_000_000 ? n : null;
}

export function formatCantidad(d: { toString(): string } | number): string {
  const n = Number(d.toString());
  return n.toLocaleString("es-AR", { maximumFractionDigits: 2 });
}
