import { FormNotaCredito } from "@/components/FormNotaCredito";
import { Titulo } from "@/components/ui";
import { fecha } from "@/lib/format";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Nota de crédito interna" };

export default async function Page() {
  const u = await requerirUsuario("nc.crear");
  return (
    <>
      <Titulo sub="Solicitud interna para que administración/facturación la revise.">Hacer nota de crédito</Titulo>
      <FormNotaCredito zonas={await opcionesZonas()} repartidor={u.nombre} fecha={fecha(new Date())} />
    </>
  );
}
