import { FormPendienteQueja } from "@/components/FormPendienteQueja";
import { Titulo } from "@/components/ui";
import { hoyAR } from "@/lib/format";
import { opcionesZonas } from "@/lib/opciones";
import { requerirUsuario } from "@/lib/session";

export const metadata = { title: "Registrar queja" };

export default async function Page() {
  const u = await requerirUsuario("queja.crear");
  return (<><Titulo>Registrar queja o reclamo</Titulo><FormPendienteQueja tipo="queja" zonas={await opcionesZonas()} responsable={u.nombre} hoy={hoyAR()} /></>);
}
