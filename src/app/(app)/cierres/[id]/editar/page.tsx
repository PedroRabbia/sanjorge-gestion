import { notFound, redirect } from "next/navigation";
import { FormCierre } from "@/components/FormCierre";
import { Aviso, Titulo } from "@/components/ui";
import { AppError } from "@/lib/errors";
import { hoyAR } from "@/lib/format";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { obtenerCierre } from "@/lib/services/cierres";

export const metadata = { title: "Corregir cierre" };

const ar = (d: { toString(): string }) => d.toString().replace(".", ",");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario("cierre.modificar");
  let c;
  try { c = await obtenerCierre(u, Number((await params).id)); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  if (c.estado !== "CONFIRMADO") redirect(`/cierres/${c.id}`);
  return (
    <>
      <Titulo sub={`Repartidor: ${c.repartidor.nombre}`}>Corregir cierre N° {c.numero}</Titulo>
      <div className="mb-4"><Aviso tipo="warn">Estás modificando un cierre histórico. Se guardará quién lo modificó, cuándo, el motivo y los valores anteriores.</Aviso></div>
      <FormCierre
        zonas={await opcionesZonas(false)}
        repartidor={c.repartidor.nombre}
        hoy={hoyAR()}
        editar={{
          id: c.id, version: c.version, numero: c.numero,
          datos: {
            zonaId: c.zonaId, fecha: c.fecha.toISOString().slice(0, 10), nroCuenta: ar(c.nroCuenta), suma: ar(c.suma), descuento: ar(c.descuento), observaciones: c.observaciones ?? "",
            gastos: c.gastos.map((g) => ({ tipo: g.tipo, descripcion: g.descripcion === "Combustible" && g.tipo === "COMBUSTIBLE" ? "" : g.descripcion, importe: ar(g.importe) })),
            recibos: c.recibos.map((r) => ({ numeroRecibo: r.numeroRecibo ?? "", clienteId: r.clienteId, clienteNombre: r.clienteNombre, importe: ar(r.importe), observaciones: r.observaciones ?? "" })),
          },
        }}
      />
    </>
  );
}
