import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirUsuario } from "@/lib/session";
import { contarPedidosPorEstado } from "@/lib/services/pedidos";
import { Aviso, BotonGrande, Estado, Tarjeta, Titulo } from "@/components/ui";
import { fechaHora, fechaSola, hoyAR } from "@/lib/format";
import { formatMonto } from "@/lib/money";
import { type SP, leerParams } from "@/lib/opciones";

export default async function Inicio({ searchParams }: { searchParams: SP }) {
  const u = await requerirUsuario();
  const sp = await leerParams(searchParams);
  const avisos = (
    <>
      {sp.sinPermiso && <div className="mb-4"><Aviso tipo="error">No tenés permiso para ver esa sección.</Aviso></div>}
      {sp.claveCambiada && <div className="mb-4"><Aviso tipo="ok">Contraseña actualizada.</Aviso></div>}
    </>
  );
  const saludo = `Hola, ${u.nombre.split(" ")[0]}`;

  if (u.rol === "VENDEDOR") {
    const c = await contarPedidosPorEstado(u);
    const observados = await prisma.pedido.findMany({ where: { vendedorId: u.id, estado: "OBSERVADO" }, orderBy: { updatedAt: "desc" }, take: 10 });
    const recientes = await prisma.pedido.findMany({ where: { vendedorId: u.id }, orderBy: { createdAt: "desc" }, take: 8 });
    return (
      <>
        {avisos}
        <Titulo sub="Tus tareas pendientes">{saludo}</Titulo>
        <div className="mb-6"><BotonGrande href="/pedidos/nuevo" icon="📝" titulo="Hacer nota de pedido" desc="Zona → cliente → productos → enviar a Sonia" /></div>
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tarjeta href="/pedidos?estado=OBSERVADO" titulo="Para corregir" valor={c.OBSERVADO} color="red" detalle="Observados por Facturación" />
          <Tarjeta href="/pedidos?estado=NUEVO" titulo="Enviados" valor={c.NUEVO} detalle="Esperando aceptación" />
          <Tarjeta href="/pedidos?estado=ACEPTADO" titulo="Aceptados" valor={c.ACEPTADO} color="amber" />
          <Tarjeta href="/pedidos?estado=FACTURADO" titulo="Facturados" valor={c.FACTURADO} color="emerald" />
        </div>
        {observados.length > 0 && (
          <div className="card mb-6 border-red-200">
            <h2 className="mb-3 font-semibold text-red-800">Pedidos que necesitan corrección</h2>
            <ul className="divide-y divide-slate-100">
              {observados.map((p) => (
                <li key={p.id} className="py-2">
                  <Link href={`/pedidos/${p.id}`} className="font-medium text-brand-700 hover:underline">Pedido N° {p.numero} · {p.clienteNombre}</Link>
                  <p className="text-sm text-red-700">{p.observacionFacturacion}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Recientes titulo="Últimos pedidos" filas={recientes.map((p) => ({ id: p.id, href: `/pedidos/${p.id}`, texto: `N° ${p.numero} · ${p.clienteNombre} (${p.zonaNombre})`, fecha: fechaHora(p.createdAt), estado: p.estado }))} />
      </>
    );
  }

  if (u.rol === "FACTURACION") {
    const c = await contarPedidosPorEstado(u);
    const ncPend = await prisma.notaCredito.count({ where: { estado: { in: ["SOLICITADA", "PENDIENTE_REVISION"] } } });
    const nuevos = await prisma.pedido.findMany({ where: { estado: "NUEVO" }, orderBy: { createdAt: "asc" }, take: 8, include: { vendedor: { select: { nombre: true } } } });
    return (
      <>
        {avisos}
        <Titulo sub="Resumen de pedidos para facturar">{saludo}</Titulo>
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tarjeta href="/recibidos?estado=NUEVO" titulo="Nuevos para aceptar" valor={c.NUEVO} color="red" />
          <Tarjeta href="/recibidos?estado=ACEPTADO" titulo="Pendientes de facturar" valor={c.ACEPTADO} color="amber" />
          <Tarjeta href="/recibidos?estado=OBSERVADO" titulo="Observados" valor={c.OBSERVADO} color="slate" detalle="Devueltos al vendedor" />
          <Tarjeta href="/notas-credito?estado=SOLICITADA" titulo="Notas de crédito a revisar" valor={ncPend} />
        </div>
        <Recientes titulo="Pedidos nuevos (más antiguos primero)" filas={nuevos.map((p) => ({ id: p.id, href: `/pedidos/${p.id}`, texto: `N° ${p.numero} · ${p.clienteNombre} · ${p.vendedor.nombre}`, fecha: fechaHora(p.createdAt), estado: p.estado }))} vacio="No hay pedidos nuevos." />
      </>
    );
  }

  if (u.rol === "REPARTIDOR") {
    const [pend, quejas, cierres, ncs] = await Promise.all([
      prisma.pendiente.count({ where: { estado: { in: ["PENDIENTE", "EN_PROCESO"] } } }),
      prisma.queja.count({ where: { estado: { not: "CERRADA" } } }),
      prisma.cierreReparto.findMany({ where: { repartidorId: u.id, estado: "CONFIRMADO" }, orderBy: [{ fecha: "desc" }, { numero: "desc" }], take: 5 }),
      prisma.notaCredito.count({ where: { repartidorId: u.id, estado: { in: ["SOLICITADA", "PENDIENTE_REVISION"] } } }),
    ]);
    return (
      <>
        {avisos}
        <Titulo sub="Panel de reparto">{saludo}</Titulo>
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          <BotonGrande href="/notas-credito/nueva" icon="🧾" titulo="1. Hacer nota de crédito" desc="Solicitud interna" />
          <BotonGrande href="/pendientes/nuevo" icon="📌" titulo="2. Registrar pendiente" />
          <BotonGrande href="/quejas" icon="📣" titulo="3. Gestionar quejas" desc="Registrar y cerrar reclamos" />
          <BotonGrande href="/cierres/nuevo" icon="💰" titulo="4. Hacer cierre de reparto" />
        </div>
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Tarjeta href="/pendientes?estado=ABIERTOS" titulo="Pendientes abiertos" valor={pend} color="red" />
          <Tarjeta href="/quejas?estado=ABIERTAS" titulo="Quejas abiertas" valor={quejas} color="amber" />
          <Tarjeta href="/notas-credito" titulo="Mis NC en revisión" valor={ncs} />
        </div>
        <Recientes titulo="Mis últimos cierres" filas={cierres.map((c) => ({ id: c.id, href: `/cierres/${c.id}`, texto: `Cierre N° ${c.numero} · ${c.zonaNombre} · Nro. final ${formatMonto(c.nroFinal)}`, fecha: fechaSola(c.fecha) }))} vacio="Todavía no hiciste cierres." />
      </>
    );
  }

  // ADMIN
  const hoy = new Date(`${hoyAR()}T00:00:00Z`);
  const [c, ncPend, pend, quejas, cierresHoy, usuarios] = await Promise.all([
    contarPedidosPorEstado(u),
    prisma.notaCredito.count({ where: { estado: { in: ["SOLICITADA", "PENDIENTE_REVISION"] } } }),
    prisma.pendiente.count({ where: { estado: { in: ["PENDIENTE", "EN_PROCESO"] } } }),
    prisma.queja.count({ where: { estado: { not: "CERRADA" } } }),
    prisma.cierreReparto.aggregate({ where: { fecha: hoy, estado: "CONFIRMADO" }, _count: true, _sum: { nroFinal: true, totalGastos: true, totalRecibos: true } }),
    prisma.usuario.count({ where: { eliminado: false, activo: true } }),
  ]);
  const ultimos = await prisma.auditoria.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { usuario: { select: { nombre: true } } } });
  return (
    <>
      {avisos}
      <Titulo sub="Resumen general de la distribuidora">{saludo}</Titulo>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tarjeta href="/recibidos?estado=NUEVO" titulo="Pedidos nuevos" valor={c.NUEVO} />
        <Tarjeta href="/recibidos?estado=ACEPTADO" titulo="Pendientes de facturar" valor={c.ACEPTADO} color="amber" />
        <Tarjeta href="/recibidos?estado=OBSERVADO" titulo="Pedidos observados" valor={c.OBSERVADO} color="red" />
        <Tarjeta href="/notas-credito?estado=SOLICITADA" titulo="NC por revisar" valor={ncPend} />
        <Tarjeta href="/pendientes?estado=ABIERTOS" titulo="Pendientes abiertos" valor={pend} color="red" />
        <Tarjeta href="/quejas?estado=ABIERTAS" titulo="Quejas abiertas" valor={quejas} color="amber" />
        <Tarjeta href={`/cierres?desde=${hoyAR()}&hasta=${hoyAR()}`} titulo="Cierres de hoy" valor={cierresHoy._count} color="emerald" detalle={`Nro. final: ${formatMonto(cierresHoy._sum.nroFinal ?? 0)}`} />
        <Tarjeta href="/admin/usuarios" titulo="Usuarios activos" valor={usuarios} color="slate" />
      </div>
      <Recientes titulo="Última actividad" filas={ultimos.map((a) => ({ id: a.id, href: "/admin/historial", texto: `${a.usuario?.nombre ?? "Sistema"} · ${a.accion.replaceAll("_", " ").toLowerCase()} ${a.entidadId ? `(#${a.entidadId})` : ""}`, fecha: fechaHora(a.createdAt) }))} />
    </>
  );
}

function Recientes({ titulo, filas, vacio = "Sin movimientos todavía." }: { titulo: string; filas: { id: number; href: string; texto: string; fecha: string; estado?: string }[]; vacio?: string }) {
  return (
    <div className="card">
      <h2 className="mb-3 font-semibold">{titulo}</h2>
      {filas.length === 0 ? (
        <p className="text-sm text-slate-500">{vacio}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filas.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <Link href={f.href} className="font-medium text-brand-700 hover:underline">{f.texto}</Link>
              <span className="flex items-center gap-2 text-slate-500">{f.estado && <Estado estado={f.estado} />}{f.fecha}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
