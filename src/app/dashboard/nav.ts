import type { Role } from "@/db/schema";

export const DASHBOARD_NAV: { href: string; label: string; emoji: string; roles: Role[] }[] = [
  { href: "/dashboard", label: "Resumen", emoji: "✨", roles: ["OWNER", "ADMIN", "WAITER", "COOK"] },
  { href: "/dashboard/orders", label: "Pedidos / POS", emoji: "🧾", roles: ["OWNER", "ADMIN", "WAITER"] },
  { href: "/dashboard/kitchen", label: "Cocina (KDS)", emoji: "🍳", roles: ["OWNER", "ADMIN", "COOK"] },
  { href: "/dashboard/menu", label: "Menú e inventario", emoji: "🍕", roles: ["OWNER", "ADMIN", "COOK"] },
  { href: "/dashboard/tables", label: "Mesas y reservas", emoji: "🪑", roles: ["OWNER", "ADMIN", "WAITER"] },
  { href: "/dashboard/customers", label: "Clientes", emoji: "👥", roles: ["OWNER", "ADMIN", "WAITER"] },
  { href: "/dashboard/expenses", label: "Gastos y proveedores", emoji: "💸", roles: ["OWNER", "ADMIN"] },
  { href: "/dashboard/team", label: "Equipo", emoji: "🧑‍🍳", roles: ["OWNER", "ADMIN"] },
  { href: "/dashboard/settings", label: "Marca y asistente IA", emoji: "🎨", roles: ["OWNER", "ADMIN"] },
];
