import type { Rol } from "@prisma/client";

export type ItemMenu = { href: string; label: string; icon: string };

export const MENU: Record<Rol, ItemMenu[]> = {
  VENDEDOR: [
    { href: "/", label: "Inicio", icon: "🏠" },
    { href: "/pedidos/nuevo", label: "Hacer nota de pedido", icon: "📝" },
    { href: "/pedidos", label: "Mis pedidos", icon: "📋" },
  ],
  FACTURACION: [
    { href: "/", label: "Inicio", icon: "🏠" },
    { href: "/recibidos", label: "Pedidos recibidos", icon: "📥" },
    { href: "/pedidos", label: "Historial de pedidos", icon: "📋" },
    { href: "/notas-credito", label: "Notas de crédito", icon: "🧾" },
  ],
  REPARTIDOR: [
    { href: "/", label: "Inicio", icon: "🏠" },
    { href: "/notas-credito/nueva", label: "Hacer nota de crédito", icon: "🧾" },
    { href: "/pendientes", label: "Pendientes", icon: "📌" },
    { href: "/quejas", label: "Quejas y reclamos", icon: "📣" },
    { href: "/cierres/nuevo", label: "Hacer cierre de reparto", icon: "💰" },
    { href: "/cierres", label: "Mis cierres", icon: "📚" },
    { href: "/notas-credito", label: "Mis notas de crédito", icon: "🗂️" },
  ],
  ADMIN: [
    { href: "/", label: "Inicio", icon: "🏠" },
    { href: "/recibidos", label: "Pedidos recibidos", icon: "📥" },
    { href: "/pedidos", label: "Pedidos", icon: "📋" },
    { href: "/notas-credito", label: "Notas de crédito", icon: "🧾" },
    { href: "/pendientes", label: "Pendientes", icon: "📌" },
    { href: "/quejas", label: "Quejas", icon: "📣" },
    { href: "/cierres", label: "Cierres de reparto", icon: "💰" },
    { href: "/cierres/comparar", label: "Comparar cierres", icon: "📊" },
    { href: "/reportes", label: "Dinero y reportes", icon: "💵" },
    { href: "/admin/usuarios", label: "Usuarios", icon: "👥" },
    { href: "/admin/clientes", label: "Clientes", icon: "🏪" },
    { href: "/admin/productos", label: "Productos", icon: "📦" },
    { href: "/admin/zonas", label: "Zonas", icon: "🗺️" },
    { href: "/admin/historial", label: "Historial", icon: "🕓" },
  ],
};
