export function money(value: number | string, currency = "USD") {
  const n = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("es-MX", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: 2 }).format(n);
}

export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: "Recibido",
  PREPARING: "En cocina",
  READY: "Listo",
  DELIVERED: "Entregado",
  PAID: "Pagado",
  CANCELLED: "Cancelado",
};
