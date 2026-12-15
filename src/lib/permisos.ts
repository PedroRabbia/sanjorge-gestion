import type { Rol } from "@prisma/client";

/**
 * Matriz de permisos por rol. Toda acción del servidor verifica uno de estos permisos.
 */
export const PERMISOS = {
  // Pedidos
  "pedido.crear": ["VENDEDOR", "ADMIN"],
  "pedido.verPropios": ["VENDEDOR"],
  "pedido.verTodos": ["ADMIN", "FACTURACION"],
  "pedido.aceptar": ["FACTURACION", "ADMIN"],
  "pedido.facturar": ["FACTURACION", "ADMIN"],
  "pedido.observar": ["FACTURACION", "ADMIN"],
  "pedido.editarAceptado": ["ADMIN"],
  // Notas de crédito internas
  "nc.crear": ["REPARTIDOR", "ADMIN"],
  "nc.verTodas": ["ADMIN", "FACTURACION"],
  "nc.revisar": ["ADMIN", "FACTURACION"],
  // Pendientes y quejas
  "pendiente.crear": ["REPARTIDOR", "ADMIN"],
  "pendiente.gestionar": ["REPARTIDOR", "ADMIN"],
  "queja.crear": ["REPARTIDOR", "ADMIN"],
  "queja.gestionar": ["REPARTIDOR", "ADMIN"],
  // Cierres
  "cierre.crear": ["REPARTIDOR", "ADMIN"],
  "cierre.verTodos": ["ADMIN"],
  "cierre.modificar": ["ADMIN"],
  "cierre.comparar": ["ADMIN"],
  // Administración
  "usuarios.gestionar": ["ADMIN"],
  "maestros.gestionar": ["ADMIN"],
  "auditoria.ver": ["ADMIN"],
  "reportes.ver": ["ADMIN"],
  "dinero.ver": ["ADMIN"],
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export function tienePermiso(rol: Rol, permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly Rol[]).includes(rol);
}

export const NOMBRE_ROL: Record<Rol, string> = {
  ADMIN: "Administrador / Dueño",
  VENDEDOR: "Vendedor",
  FACTURACION: "Facturación",
  REPARTIDOR: "Repartidor",
};
