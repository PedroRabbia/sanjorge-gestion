import { FormCierre } from "@/components/FormCierre";
import { Titulo } from "@/components/ui";
import { hoyAR } from "@/lib/format";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Cierre de reparto" };

export default async function Page() {
  const u = await requerirUsuario("cierre.crear");
  return (
    <>
      <Titulo sub={`Repartidor: ${u.nombre}. El número final se calcula automáticamente.`}>Hacer cierre de reparto</Titulo>
      <FormCierre zonas={await opcionesZonas()} repartidor={u.nombre} hoy={hoyAR()} />
    </>
  );
}
