/**
 * Carga inicial.
 *  - Producción (por defecto): crea SÓLO el administrador inicial usando
 *    ADMIN_INITIAL_USERNAME y ADMIN_INITIAL_PASSWORD. No inventa datos.
 *  - Demostración/pruebas (SEED_DEMO=1): crea usuarios, zonas, clientes y productos
 *    FICTICIOS, claramente marcados como "DEMO", para probar el sistema.
 */
import { PrismaClient, type Rol } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function usuario(username: string, nombre: string, rol: Rol, clave: string, debeCambiar = true) {
  return prisma.usuario.upsert({
    where: { username },
    update: {},
    create: { username, nombre, rol, passwordHash: await bcrypt.hash(clave, 12), debeCambiarClave: debeCambiar },
  });
}

/** Zonas reales de la distribuidora (informadas por el dueño). */
const ZONAS_REALES = ["RÍO TERCERO", "MARCOS JUÁREZ"];

async function main() {
  const demo = process.env.SEED_DEMO === "1";
  for (const nombre of ZONAS_REALES) await prisma.zona.upsert({ where: { nombre }, update: {}, create: { nombre } });

  if (!demo) {
    const username = (process.env.ADMIN_INITIAL_USERNAME ?? "admin").toLowerCase();
    const clave = process.env.ADMIN_INITIAL_PASSWORD ?? "";
    if (clave.length < 8 || !/\d/.test(clave) || !/[a-zA-Z]/.test(clave)) {
      throw new Error("Definí ADMIN_INITIAL_PASSWORD (mín. 8 caracteres, letras y números) para crear el administrador inicial.");
    }
    const admin = await usuario(username, "Administrador", "ADMIN", clave, true);
    console.log(`Zonas: ${ZONAS_REALES.join(", ")}`);
    console.log(`Administrador inicial listo: ${admin.username} (deberá cambiar la contraseña al ingresar).`);
    return;
  }

  // ---------------- DATOS DE DEMOSTRACIÓN (ficticios) ----------------
  const clave = process.env.DEMO_PASSWORD ?? "demo1234";
  await usuario("admin", "Administrador (demo)", "ADMIN", clave, false);
  await usuario("vendedor1", "Vendedor Uno (demo)", "VENDEDOR", clave, false);
  await usuario("vendedor2", "Vendedor Dos (demo)", "VENDEDOR", clave, false);
  await usuario("vendedor3", "Vendedor Tres (demo)", "VENDEDOR", clave, false);
  await usuario("sonia", "Sonia Suárez", "FACTURACION", clave, false);
  await usuario("repartidor1", "Repartidor Uno (demo)", "REPARTIDOR", clave, false);
  await usuario("repartidor2", "Repartidor Dos (demo)", "REPARTIDOR", clave, false);

  const zonas = ZONAS_REALES;
  const zonaIds: number[] = [];
  for (const nombre of zonas) zonaIds.push((await prisma.zona.upsert({ where: { nombre }, update: {}, create: { nombre } })).id);

  let n = 1;
  for (const [zi, zonaId] of zonaIds.entries()) {
    for (let i = 1; i <= 5; i++, n++) {
      const numeroCuenta = `D${String(n).padStart(4, "0")}`;
      await prisma.cliente.upsert({
        where: { numeroCuenta },
        update: {},
        create: { numeroCuenta, nombre: `Cliente Demo ${n} (${zonas[zi]})`, zonaId, localidad: "Localidad demo" },
      });
    }
  }

  const productos = ["Producto demo A", "Producto demo B", "Producto demo C", "Producto demo D", "Producto demo E", "Producto demo F", "Producto demo G", "Producto demo H"];
  for (const [i, nombre] of productos.entries()) {
    const codigo = `P${String(i + 1).padStart(3, "0")}`;
    await prisma.producto.upsert({ where: { codigo }, update: {}, create: { codigo, nombre, unidad: "unidad" } });
  }
  console.log(`Datos DEMO cargados. Usuarios: admin, vendedor1-3, sonia, repartidor1-2 · contraseña: ${clave}`);
}

main()
  .catch((e) => { console.error(e.message ?? e); process.exit(1); })
  .finally(() => prisma.$disconnect());
