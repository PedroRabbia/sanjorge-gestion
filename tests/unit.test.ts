import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularNroFinal, formatCentavos, parseCantidad, parseMontoACentavos } from "../src/lib/money";
import { tienePermiso } from "../src/lib/permisos";
import { validarClave } from "../src/lib/password";
import { parsearFilas } from "../src/lib/services/admin";

test("fórmula del cierre: NRO FINAL = NRO DE CUENTA - SUMA - DESCUENTO (ejemplo del documento)", () => {
  const final = calcularNroFinal(parseMontoACentavos("1.000.000")!, parseMontoACentavos("200.000")!, parseMontoACentavos("100.000")!);
  assert.equal(final, 700_000_00);
  assert.equal(formatCentavos(final).replace(/\s/g, " "), "$ 700.000,00");
});

test("parseo de importes en formato argentino", () => {
  assert.equal(parseMontoACentavos("1.000.000,50"), 100000050);
  assert.equal(parseMontoACentavos("1000000,5"), 100000050);
  assert.equal(parseMontoACentavos("$ 1.500"), 150000);
  assert.equal(parseMontoACentavos("1500.25"), 150025);
  assert.equal(parseMontoACentavos("0"), 0);
  assert.equal(parseMontoACentavos("abc"), null);
  assert.equal(parseMontoACentavos("1,2,3"), null);
  assert.equal(parseMontoACentavos("1.00.0"), null);
  assert.equal(parseMontoACentavos(""), null);
});

test("cantidades", () => {
  assert.equal(parseCantidad("10"), 10);
  assert.equal(parseCantidad("2,5"), 2.5);
  assert.equal(parseCantidad("0"), null);
  assert.equal(parseCantidad("-1"), null);
  assert.equal(parseCantidad("x"), null);
});

test("permisos por rol", () => {
  assert.equal(tienePermiso("VENDEDOR", "pedido.facturar"), false);
  assert.equal(tienePermiso("VENDEDOR", "pedido.aceptar"), false);
  assert.equal(tienePermiso("FACTURACION", "pedido.facturar"), true);
  assert.equal(tienePermiso("REPARTIDOR", "cierre.modificar"), false);
  assert.equal(tienePermiso("REPARTIDOR", "cierre.crear"), true);
  assert.equal(tienePermiso("ADMIN", "usuarios.gestionar"), true);
  assert.equal(tienePermiso("FACTURACION", "usuarios.gestionar"), false);
});

test("contraseñas seguras", () => {
  assert.ok(validarClave("corta1"));
  assert.ok(validarClave("sololetras"));
  assert.equal(validarClave("buena1234"), null);
});

test("pegado desde Excel", () => {
  assert.deepEqual(parsearFilas("A1\tUno\nB2\tDos\n"), [["A1", "Uno"], ["B2", "Dos"]]);
  assert.deepEqual(parsearFilas("A1;Uno;caja"), [["A1", "Uno", "caja"]]);
});
