import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, type Product } from "@/db/schema";
import { MANAGER_ROLES, requireStaff } from "@/lib/auth";
import { money } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { SubmitButton } from "@/components/SubmitButton";
import { Badge, Card, Flash, PageHeader, type SP } from "@/components/ui";
import { adjustStock, deleteCategory, deleteProduct, saveCategory, saveProduct } from "../actions";

type Cat = { id: string; name: string; emoji: string };

function ProductFields({ p, cats }: { p?: Product; cats: Cat[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="sm:col-span-2"><label className="label">Nombre</label><input name="name" required defaultValue={p?.name} className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Descripción (la IA la usa para recomendar)</label><textarea name="description" rows={2} defaultValue={p?.description} className="input" /></div>
      <div><label className="label">Precio</label><input name="price" type="number" step="0.01" min="0.01" required defaultValue={p?.price} className="input" /></div>
      <div><label className="label">Precio anterior (tachado)</label><input name="compareAtPrice" type="number" step="0.01" defaultValue={p?.compareAtPrice ?? ""} className="input" /></div>
      <div>
        <label className="label">Categoría</label>
        <select name="categoryId" defaultValue={p?.categoryId ?? ""} className="input">
          <option value="">Sin categoría</option>
          {cats.map((c) => (<option key={c.id} value={c.id}>{c.emoji} {c.name}</option>))}
        </select>
      </div>
      <div><label className="label">Tiempo de preparación (min)</label><input name="prepMinutes" type="number" min={1} defaultValue={p?.prepMinutes ?? 15} className="input" /></div>
      <div><label className="label">Stock</label><input name="stock" type="number" min={0} defaultValue={p?.stock ?? 50} className="input" /></div>
      <div><label className="label">Stock mínimo</label><input name="minStock" type="number" min={0} defaultValue={p?.minStock ?? 5} className="input" /></div>
      <div className="sm:col-span-2"><label className="label">URL de la imagen</label><input name="imageUrl" type="url" defaultValue={p?.imageUrl} className="input" placeholder="https://…" /></div>
      <div className="sm:col-span-2"><label className="label">Etiquetas separadas por coma (saludable, picante, vegano…)</label><input name="tags" defaultValue={p?.tags.join(", ")} className="input" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Visible para clientes</label>
    </div>
  );
}

export default async function MenuPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant, user, impersonating } = await requireStaff(["OWNER", "ADMIN", "COOK"]);
  const canEdit = impersonating || MANAGER_ROLES.includes(user.role);
  const [cats, list] = await Promise.all([
    db.select().from(categories).where(eq(categories.tenantId, tenant.id)).orderBy(asc(categories.sort), asc(categories.name)),
    db.select().from(products).where(eq(products.tenantId, tenant.id)).orderBy(asc(products.name)),
  ]);

  return (
    <>
      <PageHeader title="Menú e inventario" subtitle={`${list.length} de ${PLANS[tenant.plan].maxProducts} platillos en tu plan`} />
      <Flash sp={sp} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card>
          <ul className="divide-y divide-black/5">
            {list.map((p) => {
              const cat = cats.find((c) => c.id === p.categoryId);
              return (
                <li key={p.id} className="py-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-[var(--color-lilac)]">🍽️</div>}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name} {!p.active && <Badge value="x" label="Oculto" />}</p>
                      <p className="text-xs text-[var(--color-muted)]">{cat ? `${cat.emoji} ${cat.name}` : "Sin categoría"} · {money(p.price, tenant.currency)} · ⭐ {p.rating} · {p.prepMinutes} min</p>
                    </div>
                    <form action={adjustStock} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={p.id} />
                      <input name="stock" type="number" min={0} defaultValue={p.stock} className={`input w-20 text-center ${p.stock <= p.minStock ? "border-rose-300 bg-rose-50" : ""}`} />
                      <button className="btn btn-light px-3 py-1.5 text-xs">OK</button>
                    </form>
                  </div>
                  {canEdit && (
                    <details className="mt-2 rounded-2xl bg-white/60 px-3 py-2">
                      <summary className="cursor-pointer text-xs text-[var(--color-muted)]">Editar</summary>
                      <form action={saveProduct} className="mt-3 space-y-3">
                        <ProductFields p={p} cats={cats} />
                        <div className="flex justify-between">
                          <SubmitButton className="btn btn-dark">Guardar</SubmitButton>
                          <button formAction={deleteProduct} className="btn btn-danger">Eliminar</button>
                        </div>
                      </form>
                    </details>
                  )}
                </li>
              );
            })}
            {list.length === 0 && <li className="py-10 text-center text-sm text-[var(--color-muted)]">Aún no hay platillos. Agrega el primero →</li>}
          </ul>
        </Card>

        {canEdit && (
          <div className="space-y-4">
            <Card title="Nuevo platillo">
              <form action={saveProduct} className="space-y-3">
                <ProductFields cats={cats} />
                <SubmitButton>Agregar platillo</SubmitButton>
              </form>
            </Card>
            <Card title="Categorías">
              <ul className="mb-3 space-y-1.5 text-sm">
                {cats.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2">
                    <span>{c.emoji} {c.name}</span>
                    <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-rose-600">Eliminar</button></form>
                  </li>
                ))}
              </ul>
              <form action={saveCategory} className="flex gap-2">
                <input name="emoji" placeholder="🍜" className="input w-16 text-center" />
                <input name="name" placeholder="Nueva categoría" className="input" required />
                <button className="btn btn-dark">+</button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
