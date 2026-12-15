/**
 * Pruebas de integración contra una base PostgreSQL de prueba (se limpia al iniciar).
 * Ejecutar con: DATABASE_URL=<base de prueba> npm test
 */
import { before, after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db";
import { hashClave } from "../src/lib/password";
import { AppError } from "../src/lib/errors";
import { aceptarPedido, crearPedido, editarPedido, facturarPedido, listarPedidos, obtenerPedido, observarPedido } from "../src/lib/services/pedidos";
import { anularCierre, compararCierres, crearCierre, listarCierres, modificarCierre, obtenerCierre } from "../src/lib/services/cierres";
import { cambiarEstadoNotaCredito, cambiarEstadoPendiente, cambiarEstadoQueja, crearNotaCredito, crearPendiente, crearQueja } from "../src/lib/services/reparto";
import { crearUsuario, editarUsuario, eliminarUsuario, importarClientes, importarProductos } from "../src/lib/services/admin";
import { iniciarSesion, obtenerUsuarioPorToken, MAX_INTENTOS } from "../src/lib/services/auth";
import type { Rol } from "@prisma/client";

if (!process.env.DATABASE_URL?.includes("test")) throw new Error("Las pruebas sólo corren contra una base cuyo nombre contenga 'test'.");

type A = { id: number; rol: Rol };
let admin: A, v1: A, v2: A, sonia: A, r1: A, r2: A;
let zonaId: number, zona2Id: number, clienteId: number, clienteOtraZona: number;

async function rechaza(p: Promise<unknown>, contiene?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(e instanceof AppError, `Se esperaba AppError y llegó ${e}`);
    if (contiene) assert.match((e as Error).message, new RegExp(contiene, "i"));
    return true;
  });
}

before(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "Auditoria","Recibo","Gasto","CierreReparto","Queja","Pendiente","NotaCreditoItem","NotaCredito","PedidoEvento","PedidoItem","Pedido","Producto","Cliente","Zona","Sesion","Usuario" RESTART IDENTITY CASCADE`);
  const h = await hashClave("prueba1234");
  const mk = async (username: string, rol: Rol) => { const u = await prisma.usuario.create({ data: { username, nombre: username, rol, passwordHash: h, debeCambiarClave: false } }); return { id: u.id, rol: u.rol }; };
  admin = await mk("admin", "ADMIN");
  v1 = await mk("v1", "VENDEDOR");
  v2 = await mk("v2", "VENDEDOR");
  sonia = await mk("sonia", "FACTURACION");
  r1 = await mk("r1", "REPARTIDOR");
  r2 = await mk("r2", "REPARTIDOR");
  zonaId = (await prisma.zona.create({ data: { nombre: "RÍO TERCERO" } })).id;
  zona2Id = (await prisma.zona.create({ data: { nombre: "OTRA" } })).id;
  clienteId = (await prisma.cliente.create({ data: { numeroCuenta: "T001", nombre: "Cliente Test", zonaId } })).id;
  clienteOtraZona = (await prisma.cliente.create({ data: { numeroCuenta: "T002", nombre: "Cliente Otra", zonaId: zona2Id } })).id;
  await prisma.producto.createMany({ data: [{ codigo: "A1", nombre: "Prod A" }, { codigo: "B2", nombre: "Prod B" }] });
});

after(async () => { await prisma.$disconnect(); });

describe("Notas de pedido y facturación", () => {
  test("flujo completo: crear → aceptar → facturar, con historial", async () => {
    const p = await crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId, observaciones: "obs", items: [{ codigo: "a1", cantidad: "3" }, { codigo: "B2", cantidad: "1,5" }, { codigo: "A1", cantidad: 2 }] });
    const full = await obtenerPedido(v1, p.id);
    assert.equal(full.estado, "NUEVO");
    assert.equal(full.clienteCuenta, "T001");
    assert.equal(full.items.length, 2, "códigos repetidos se unifican");
    assert.equal(full.items.find((i) => i.codigo === "A1")!.cantidad.toString(), "5");
    assert.equal(full.items[0].nombre, "Prod A", "nombre completado automáticamente");

    await rechaza(aceptarPedido(v1, p.id, 1), "permiso");
    await rechaza(facturarPedido(v1, p.id, 1), "permiso");
    await rechaza(facturarPedido(sonia, p.id, 1), "Primero hay que ACEPTAR");
    await aceptarPedido(sonia, p.id, 1);
    await rechaza(editarPedido(v1, p.id, 2, { zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] }), "autorización");
    await facturarPedido(sonia, p.id, 2, "A-0001-123");
    const fin = await obtenerPedido(sonia, p.id);
    assert.equal(fin.estado, "FACTURADO");
    assert.equal(fin.aceptadoPorId, sonia.id);
    assert.equal(fin.facturadoPorId, sonia.id);
    assert.deepEqual(fin.eventos.map((e) => e.estadoNuevo), ["NUEVO", "ACEPTADO", "FACTURADO"]);
    await rechaza(editarPedido(admin, p.id, 3, { zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] }), "facturado");
  });

  test("prevención de duplicados (doble clic)", async () => {
    const clave = randomUUID();
    const a = await crearPedido(v1, { claveEnvio: clave, zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] });
    const b = await crearPedido(v1, { claveEnvio: clave, zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] });
    assert.equal(a.id, b.id);
    const [c, d] = await Promise.all([
      crearPedido(v1, { claveEnvio: "doble-" + clave, zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] }),
      crearPedido(v1, { claveEnvio: "doble-" + clave, zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] }),
    ]);
    assert.equal(c.id, d.id);
  });

  test("validaciones: cliente de otra zona, código inexistente, sin productos", async () => {
    await rechaza(crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId: clienteOtraZona, items: [{ codigo: "A1", cantidad: 1 }] }), "no pertenece");
    await rechaza(crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId, items: [{ codigo: "ZZZ", cantidad: 1 }] }), "no existe");
    await rechaza(crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId, items: [] }), "al menos un producto");
    await rechaza(crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId, items: [{ codigo: "A1", cantidad: "0" }] }), "Cantidad");
    await rechaza(crearPedido(r1, { claveEnvio: randomUUID(), zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] }), "permiso");
  });

  test("observar → vendedor corrige → vuelve a NUEVO, manteniendo historial", async () => {
    const p = await crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] });
    await rechaza(observarPedido(sonia, p.id, 1, "  "), "obligatorio");
    await observarPedido(sonia, p.id, 1, "Falta el producto B2");
    await rechaza(editarPedido(v2, p.id, 2, { zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] }), "autorización");
    await editarPedido(v1, p.id, 2, { zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }, { codigo: "B2", cantidad: 4 }] });
    const x = await obtenerPedido(v1, p.id);
    assert.equal(x.estado, "NUEVO");
    assert.equal(x.items.length, 2);
    assert.deepEqual(x.eventos.map((e) => e.accion), ["ENVIADO", "OBSERVADO", "CORREGIDO_Y_REENVIADO"]);
    const aud = await prisma.auditoria.findFirst({ where: { entidad: "Pedido", entidadId: String(p.id), accion: "PEDIDO_MODIFICADO" } });
    assert.ok(aud, "la modificación quedó auditada");
  });

  test("control de acceso simultáneo (versión desactualizada)", async () => {
    const p = await crearPedido(v1, { claveEnvio: randomUUID(), zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] });
    await aceptarPedido(sonia, p.id, 1);
    await rechaza(observarPedido(admin, p.id, 1, "x"), "Otro usuario");
  });

  test("cada vendedor ve sólo sus pedidos", async () => {
    const p = await crearPedido(v2, { claveEnvio: randomUUID(), zonaId, clienteId, items: [{ codigo: "A1", cantidad: 1 }] });
    await rechaza(obtenerPedido(v1, p.id), "no encontrado");
    const l1 = await listarPedidos(v1, {});
    assert.ok(l1.every((x) => x.vendedorId === v1.id));
    const ls = await listarPedidos(sonia, {});
    assert.ok(ls.some((x) => x.vendedorId === v2.id));
  });
});

describe("Cierres de reparto", () => {
  const base = { zonaId: 0, fecha: "2026-12-01", nroCuenta: "1.000.000", suma: "200.000", descuento: "100.000", observaciones: "", gastos: [] as never[], recibos: [] as never[] };

  test("calcula NRO FINAL en el servidor y guarda gastos y recibos por separado", async () => {
    const c = await crearCierre(r1, {
      ...base, zonaId, claveEnvio: randomUUID(),
      gastos: [{ tipo: "COMBUSTIBLE", importe: "15.000" }, { tipo: "OTRO", descripcion: "Peaje", importe: "2.500,50" }] as never[],
      recibos: [{ numeroRecibo: "0001", clienteId, importe: "50.000", observaciones: "" }, { clienteNombre: "Cliente suelto", importe: "1.000" }] as never[],
    });
    assert.equal(c.nroFinal.toString(), "700000");
    assert.equal(c.totalGastos.toString(), "17500.5");
    assert.equal(c.totalRecibos.toString(), "51000");
    const full = await obtenerCierre(r1, c.id);
    assert.equal(full.gastos.length, 2);
    assert.equal(full.recibos.length, 2);
    assert.equal(full.zonaNombre, "RÍO TERCERO");
    assert.match(full.recibos[0].clienteNombre, /T001/);
  });

  test("evita cierres duplicados de la misma zona y fecha salvo confirmación", async () => {
    await rechaza(crearCierre(r1, { ...base, zonaId, claveEnvio: randomUUID() }), "Ya cargaste");
    const c2 = await crearCierre(r1, { ...base, zonaId, claveEnvio: randomUUID(), confirmarDuplicado: true });
    assert.ok(c2.id);
  });

  test("validaciones de importes y fecha", async () => {
    await rechaza(crearCierre(r1, { ...base, zonaId, nroCuenta: "abc", claveEnvio: randomUUID() }), "inválido");
    await rechaza(crearCierre(r1, { ...base, zonaId, suma: "-5", claveEnvio: randomUUID() }), "negativo");
    await rechaza(crearCierre(r1, { ...base, zonaId, fecha: "2099-01-01", claveEnvio: randomUUID() }), "futura");
    await rechaza(crearCierre(r1, { ...base, zonaId, fecha: "2026-11-30", claveEnvio: randomUUID(), gastos: [{ tipo: "OTRO", descripcion: "", importe: "10" }] as never[] }), "Describí");
    await rechaza(crearCierre(v1, { ...base, zonaId, fecha: "2026-11-29", claveEnvio: randomUUID() }), "permiso");
  });

  test("el repartidor no puede modificar cierres; el admin sí, con auditoría", async () => {
    const c = await crearCierre(r2, { ...base, zonaId, fecha: "2026-12-02", claveEnvio: randomUUID() });
    await rechaza(modificarCierre(r2, c.id, 1, { ...base, zonaId, nroCuenta: "5" }, "x"), "permiso");
    await rechaza(obtenerCierre(r1, c.id), "no encontrado");
    await rechaza(modificarCierre(admin, c.id, 1, { ...base, zonaId, fecha: "2026-12-02" }, ""), "obligatorio");
    await modificarCierre(admin, c.id, 1, { ...base, zonaId, fecha: "2026-12-02", nroCuenta: "1.100.000" }, "Error de tipeo");
    const m = await obtenerCierre(admin, c.id);
    assert.equal(m.nroFinal.toString(), "800000");
    assert.equal(m.modificadoPorId, admin.id);
    const aud = await prisma.auditoria.findFirst({ where: { accion: "CIERRE_MODIFICADO", entidadId: String(c.id) } });
    assert.equal((aud!.detalle as { motivo: string }).motivo, "Error de tipeo");
    await anularCierre(admin, c.id, 2, "Duplicado");
    const lista = await listarCierres(admin, { usuarioId: String(r2.id) });
    assert.equal(lista.length, 0, "los anulados no se cuentan por defecto");
    const conAnulados = await listarCierres(admin, { usuarioId: String(r2.id), incluirAnulados: "1" });
    assert.equal(conAnulados.length, 1, "pero no se borran");
  });

  test("comparación por zona y repartidor", async () => {
    await crearCierre(r2, { ...base, zonaId: zona2Id, fecha: "2026-12-03", claveEnvio: randomUUID() });
    const filas = await compararCierres(admin, { desde: "2026-12-01", hasta: "2026-12-31" }, "ambos");
    assert.ok(filas.length >= 2);
    const r1Rio = filas.find((f) => f.repartidor === "r1" && f.zona === "RÍO TERCERO")!;
    assert.equal(r1Rio.cierres, 2);
    assert.equal(r1Rio.nroFinal, 2 * 700_000_00);
    await rechaza(compararCierres(r1, {}, "zona"), "permiso");
  });
});

describe("Notas de crédito, pendientes y quejas", () => {
  test("nota de crédito interna: estados y permisos", async () => {
    const nc = await crearNotaCredito(r1, { claveEnvio: randomUUID(), zonaId, clienteId, numeroFactura: "A-1", motivo: "Rotura", items: [{ codigo: "A1", cantidad: 2 }] });
    assert.equal(nc.estado, "SOLICITADA");
    await rechaza(cambiarEstadoNotaCredito(r1, nc.id, 1, "APROBADA"), "permiso");
    await rechaza(cambiarEstadoNotaCredito(sonia, nc.id, 1, "RECHAZADA", ""), "motivo");
    await cambiarEstadoNotaCredito(sonia, nc.id, 1, "APROBADA", "ok");
    await cambiarEstadoNotaCredito(admin, nc.id, 2, "RESUELTA");
    await rechaza(cambiarEstadoNotaCredito(admin, nc.id, 3, "APROBADA"), "cerrada");
    await rechaza(crearNotaCredito(r1, { claveEnvio: randomUUID(), zonaId, clienteId, motivo: "", items: [{ codigo: "A1", cantidad: 1 }] }), "Motivo");
  });

  test("pendientes: abiertos y resueltos", async () => {
    const p = await crearPendiente(r1, { claveEnvio: randomUUID(), zonaId, clienteId, descripcion: "Llevar cajón" });
    await cambiarEstadoPendiente(r1, p.id, 1, "EN_PROCESO");
    await rechaza(cambiarEstadoPendiente(r1, p.id, 2, "RESUELTO", ""), "resolvió");
    await cambiarEstadoPendiente(r2, p.id, 2, "RESUELTO", "Entregado");
    const x = await prisma.pendiente.findUniqueOrThrow({ where: { id: p.id } });
    assert.equal(x.resueltoPorId, r2.id);
    await rechaza(cambiarEstadoPendiente(r1, p.id, 3, "PENDIENTE"), "administrador");
  });

  test("quejas: cierre guarda usuario y solución", async () => {
    const q = await crearQueja(r1, { claveEnvio: randomUUID(), zonaId, clienteId, descripcion: "Llegó tarde", fechaReclamo: "2026-12-01" });
    await rechaza(cambiarEstadoQueja(r1, q.id, 1, "CERRADA", ""), "solución");
    await cambiarEstadoQueja(r1, q.id, 1, "CERRADA", "Se reprogramó la entrega");
    const x = await prisma.queja.findUniqueOrThrow({ where: { id: q.id } });
    assert.equal(x.estado, "CERRADA");
    assert.equal(x.cerradaPorId, r1.id);
    assert.equal(x.solucion, "Se reprogramó la entrega");
    assert.ok(x.fechaCierre);
    await rechaza(crearQueja(v1, { claveEnvio: randomUUID(), zonaId, clienteId, descripcion: "x" }), "permiso");
  });
});

describe("Usuarios, sesiones e importación", () => {
  test("crear usuario, login, bloqueo por intentos fallidos", async () => {
    await rechaza(crearUsuario(admin, { username: "nuevo", nombre: "Nuevo", rol: "VENDEDOR", clave: "123" }), "8 caracteres");
    await crearUsuario(admin, { username: "Nuevo", nombre: "Nuevo", rol: "VENDEDOR", clave: "clave1234" });
    await rechaza(crearUsuario(admin, { username: "nuevo", nombre: "Otro", rol: "VENDEDOR", clave: "clave1234" }), "Ya existe");
    await rechaza(crearUsuario(v1, { username: "x123", nombre: "X", rol: "ADMIN", clave: "clave1234" }), "permiso");
    const { token } = await iniciarSesion("NUEVO", "clave1234");
    const u = await obtenerUsuarioPorToken(token);
    assert.equal(u?.username, "nuevo");
    assert.equal(u?.debeCambiarClave, true);
    for (let i = 0; i < MAX_INTENTOS; i++) await rechaza(iniciarSesion("nuevo", "mala1234"), "incorrectos");
    await rechaza(iniciarSesion("nuevo", "clave1234"), "bloqueado");
    await rechaza(iniciarSesion("noexiste", "clave1234"), "incorrectos");
  });

  test("eliminar usuario lo desactiva y cierra sesiones, sin borrar historial", async () => {
    const u = await crearUsuario(admin, { username: "temporal", nombre: "Temporal", rol: "REPARTIDOR", clave: "clave1234" });
    const { token } = await iniciarSesion("temporal", "clave1234");
    await eliminarUsuario(admin, u.id);
    assert.equal(await obtenerUsuarioPorToken(token), null);
    assert.ok(await prisma.usuario.findUnique({ where: { id: u.id } }));
    await rechaza(eliminarUsuario(admin, admin.id), "propio");
    await rechaza(editarUsuario(admin, admin.id, { nombre: "admin", rol: "VENDEDOR", activo: true }), "administrador");
  });

  test("importación de productos y clientes pegados desde Excel", async () => {
    const rp = await importarProductos(admin, "CODIGO\tNOMBRE\nc3\tProd C\nA1\tProd A renombrado\n\tsin codigo");
    assert.deepEqual([rp.creados, rp.actualizados, rp.errores.length], [1, 1, 1]);
    const rc = await importarClientes(admin, "T100;Cliente Nuevo;ZONA NUEVA;Calle 1;Pueblo;123");
    assert.equal(rc.creados, 1);
    assert.ok(await prisma.zona.findUnique({ where: { nombre: "ZONA NUEVA" } }));
  });
});
