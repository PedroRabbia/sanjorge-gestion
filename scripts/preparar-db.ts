/**
 * Se ejecuta durante el build en Vercel / Netlify.
 * Si hay base configurada: aplica migraciones y la carga inicial (idempotente).
 *  - Para migrar usa la conexión directa (sin "-pooler" de Neon).
 *  - Carga inicial: SEED_DEMO=1 (datos ficticios) o ADMIN_INITIAL_PASSWORD (sólo administrador).
 */
import { execSync } from "node:child_process";

const e = process.env;
let directa = e.DATABASE_URL_UNPOOLED || e.NETLIFY_DATABASE_URL_UNPOOLED || e.DATABASE_URL || e.NETLIFY_DB_URL || e.NETLIFY_DATABASE_URL;
if (!directa) {
  console.warn("⚠ No hay DATABASE_URL: se compila sin preparar la base. Configurá la base y volvé a desplegar.");
  process.exit(0);
}
directa = directa.replace(/-pooler\./, "."); // Neon: conexión directa para migraciones
const env = { ...process.env, DATABASE_URL: directa };
console.log("→ Aplicando migraciones de la base de datos…");
execSync("npx prisma migrate deploy", { stdio: "inherit", env });
if (e.SEED_DEMO === "1" || e.ADMIN_INITIAL_PASSWORD) {
  console.log("→ Carga inicial…");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
}
