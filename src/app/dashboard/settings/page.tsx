import { MANAGER_ROLES, requireStaff } from "@/lib/auth";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, Flash, PageHeader, type SP } from "@/components/ui";
import { saveSettings } from "../actions";

export default async function Settings({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const b = tenant.branding;
  return (
    <>
      <PageHeader title="Marca y asistente IA" subtitle={`Tu app pública: /r/${tenant.slug}`} />
      <Flash sp={sp} />
      <form action={saveSettings} className="grid gap-4 xl:grid-cols-2">
        <Card title="Marca">
          <div className="space-y-3">
            <div><label className="label">Nombre del restaurante</label><input name="name" defaultValue={tenant.name} className="input" /></div>
            <div><label className="label">Frase de bienvenida</label><input name="tagline" defaultValue={b.tagline} className="input" placeholder="Dime tu antojo, yo me encargo del resto" /></div>
            <div className="flex gap-3">
              <div className="flex-1"><label className="label">Color principal (botones)</label><input name="primary" type="color" defaultValue={b.primary} className="h-11 w-full rounded-xl" /></div>
              <div className="flex-1"><label className="label">Color de acento</label><input name="accent" type="color" defaultValue={b.accent} className="h-11 w-full rounded-xl" /></div>
            </div>
            <div><label className="label">Logo (URL)</label><input name="logoUrl" type="url" defaultValue={b.logoUrl} className="input" /></div>
            <div>
              <label className="label">Moneda</label>
              <select name="currency" defaultValue={tenant.currency} className="input">
                {["USD", "MXN", "EUR", "COP", "ARS", "CLP", "PEN", "GTQ"].map((c) => (<option key={c}>{c}</option>))}
              </select>
            </div>
          </div>
        </Card>
        <Card title="Asistente IA (DeepSeek)">
          <div className="space-y-3">
            <div><label className="label">Nombre del asistente</label><input name="agentName" defaultValue={tenant.agentName} className="input" /></div>
            <div>
              <label className="label">Indicaciones para el asistente (promociones, tono, políticas, horarios)</label>
              <textarea name="agentInstructions" rows={9} maxLength={2000} defaultValue={tenant.agentInstructions} className="input" placeholder="Ej.: Los martes hay 2x1 en tacos. Entregamos sólo en la colonia Centro. Cerramos a las 23:00." />
            </div>
            <p className="text-xs text-[var(--color-muted)]">El asistente sólo recomienda platillos activos y con stock de tu menú. Los precios siempre se toman de la base de datos.</p>
          </div>
        </Card>
        <div className="xl:col-span-2"><SubmitButton className="btn btn-dark px-8 py-3">Guardar cambios</SubmitButton></div>
      </form>
    </>
  );
}
