import { FormPendienteQueja } from "@/components/FormPendienteQueja";
import { Titulo } from "@/components/ui";
import { hoyAR } from "@/lib/format";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Registrar pendiente" };

export default async function Page() {
  const u = await requerirUsuario("pendiente.crear");
  return (<><Titulo>Registrar pendiente</Titulo><FormPendienteQueja tipo="pendiente" zonas={await opcionesZonas()} responsable={u.nombre} hoy={hoyAR()} /></>);
}
