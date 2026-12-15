/**
 * Copia de seguridad manual de la base de datos con pg_dump.
 * Uso: npm run db:backup   (requiere tener instalado pg_dump / PostgreSQL client)
 * Genera backups/sanjorge_AAAA-MM-DD_HHMM.dump  (restaurar con pg_restore).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const url = process.env.DATABASE_URL;
if (!url) { console.error("Falta DATABASE_URL"); process.exit(1); }
const dir = join(process.cwd(), "backups");
mkdirSync(dir, { recursive: true });
const ts = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 16).replace("T", "_").replace(":", "");
const archivo = join(dir, `sanjorge_${ts}.dump`);
execFileSync("pg_dump", ["--format=custom", "--no-owner", `--file=${archivo}`, url.replace(/\?schema=public$/, "")], { stdio: "inherit" });
console.log(`Copia de seguridad creada: ${archivo}`);
