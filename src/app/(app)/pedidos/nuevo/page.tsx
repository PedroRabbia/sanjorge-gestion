import { FormPedido } from "@/components/FormPedido";
import { Titulo } from "@/components/ui";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";
import { fechaHora } from "@/lib/format";

export const metadata = { title: "Nota de pedido" };

export default async function Page() {
  const u = await requerirUsuario("pedido.crear");
  return (
    <>
      <Titulo sub={`Vendedor: ${u.nombre} · ${fechaHora(new Date())}. El número de pedido se asigna al enviar.`}>Nota de pedido</Titulo>
      <FormPedido zonas={await opcionesZonas()} vendedor={u.nombre} />
    </>
  );
}
