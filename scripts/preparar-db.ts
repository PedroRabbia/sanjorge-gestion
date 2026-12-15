/**
 * Se ejecuta durante el build en Vercel (script "vercel-build").
 * Si hay base configurada: aplica migraciones y la carga inicial (idempotente).
 *  - Usa DATABASE_URL_UNPOOLED (conexión directa de Neon) para migrar, si existe.
 *  - Carga inicial: SEED_DEMO=1 (datos ficticios) o ADMIN_INITIAL_PASSWORD (sólo administrador).
 */
import { execSync } from "node:child_process";

const directa = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!directa) {
  console.warn("⚠ No hay DATABASE_URL: se compila sin preparar la base. Conectá una base (Neon) y volvé a desplegar.");
  process.exit(0);
}
const env = { ...process.env, DATABASE_URL: directa };
console.log("→ Aplicando migraciones de la base de datos…");
execSync("npx prisma migrate deploy", { stdio: "inherit", env });
if (process.env.SEED_DEMO === "1" || process.env.ADMIN_INITIAL_PASSWORD) {
  console.log("→ Carga inicial…");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
}
