/** Barra de filtros por GET (fecha, zona, cliente, usuario, estado). */
type Opcion = { value: string | number; label: string };

export function Filtros({
  valores,
  zonas,
  usuarios,
  estados,
  usuarioLabel = "Usuario",
  estadoLabel = "Estado",
  clienteLabel = "Cliente",
  clientePlaceholder = "Nombre o cuenta",
  cliente = true,
  fechas = true,
  extra,
}: {
  valores: Record<string, string | undefined>;
  zonas?: Opcion[];
  usuarios?: Opcion[];
  estados?: Opcion[];
  usuarioLabel?: string;
  estadoLabel?: string;
  clienteLabel?: string;
  clientePlaceholder?: string;
  cliente?: boolean;
  fechas?: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <form method="get" className="card mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {estados && (
        <div>
          <label className="label" htmlFor="f-estado">{estadoLabel}</label>
          <select id="f-estado" name="estado" defaultValue={valores.estado ?? ""} className="input">
            <option value="">Todos</option>
            {estados.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
        </div>
      )}
      {zonas && (
        <div>
          <label className="label" htmlFor="f-zona">Zona</label>
          <select id="f-zona" name="zonaId" defaultValue={valores.zonaId ?? ""} className="input">
            <option value="">Todas</option>
            {zonas.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
          </select>
        </div>
      )}
      {usuarios && (
        <div>
          <label className="label" htmlFor="f-usuario">{usuarioLabel}</label>
          <select id="f-usuario" name="usuarioId" defaultValue={valores.usuarioId ?? ""} className="input">
            <option value="">Todos</option>
            {usuarios.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
          </select>
        </div>
      )}
      {cliente && (
        <div>
          <label className="label" htmlFor="f-cliente">{clienteLabel}</label>
          <input id="f-cliente" name="cliente" defaultValue={valores.cliente ?? ""} placeholder={clientePlaceholder} className="input" />
        </div>
      )}
      {fechas && (
        <>
          <div>
            <label className="label" htmlFor="f-desde">Desde</label>
            <input id="f-desde" type="date" name="desde" defaultValue={valores.desde ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="f-hasta">Hasta</label>
            <input id="f-hasta" type="date" name="hasta" defaultValue={valores.hasta ?? ""} className="input" />
          </div>
        </>
      )}
      {extra}
      <div className="col-span-2 flex items-end gap-2 sm:col-span-3 lg:col-span-6">
        <button className="btn-primary" type="submit">Filtrar</button>
        <a className="btn-secondary" href="?">Limpiar</a>
      </div>
    </form>
  );
}
