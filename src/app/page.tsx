import Link from "next/link";
import { PLANS } from "@/lib/plans";
import { MiniOrb } from "@/components/concierge/Orb";

const FEATURES = [
  { emoji: "💬", title: "Concierge por chat", text: "Tus clientes dicen su antojo y la IA les muestra platillos de TU menú con foto, precio y botón de pedir." },
  { emoji: "🛒", title: "Del antojo al carrito", text: "La IA recomienda según tiempo, presupuesto o antojo y arma el carrito en una conversación." },
  { emoji: "🍳", title: "Cocina y caja", text: "Los pedidos llegan al panel y a la pantalla de cocina al instante. Mesas, reservas, inventario y gastos." },
  { emoji: "🔒", title: "Tus datos, sólo tuyos", text: "Cada restaurante tiene su propio menú, clientes y pedidos, aislados de los demás." },
];

export default function Home() {
  return (
    <main className="bg-dream min-h-[100dvh]">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="orb inline-block h-8 w-8" /> Nanoclaw
        </Link>
        <div className="flex gap-2">
          <Link href="/login" className="btn btn-light">Entrar</Link>
          <Link href="/signup" className="btn btn-dark">Empezar gratis</Link>
        </div>
      </nav>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 md:grid-cols-2">
        <div>
          <p className="text-sm text-[var(--color-muted)]">Pedidos con IA para restaurantes</p>
          <h1 className="mt-3 text-[44px] font-semibold leading-[1.05] tracking-[-0.03em] text-[#3d3747] md:text-[58px]">
            Dime tu antojo,<br />yo me encargo del resto.
          </h1>
          <p className="mt-5 max-w-md text-lg text-[#6b6478]">
            Dale a tu restaurante un concierge con DeepSeek que recomienda, vende y toma pedidos por chat — con tu propio panel de administración.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-dark px-6 py-3 text-base">Crear mi restaurante</Link>
            <Link href="/r/demo-burger-pizza" className="btn btn-light px-6 py-3 text-base">Probar la demo →</Link>
          </div>
        </div>
        <div className="relative mx-auto w-[300px]">
          <div className="glass rounded-[44px] p-5 pb-8">
            <div className="mx-auto h-6 w-28 rounded-full bg-black" />
            <div className="orb mx-auto mt-10 h-40 w-40" />
            <p className="mt-5 text-center text-xs text-[var(--color-muted)]">Pedidos con IA</p>
            <p className="mt-1 text-center text-xl font-semibold leading-tight text-[#5b5566]">Dime tu antojo,<br />yo me encargo del resto</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs">
              {["🍔 Lo más pedido", "🥗 Saludable", "🍕 Pizza", "🌮 Tacos"].map((c) => (
                <span key={c} className="glass rounded-full px-3 py-1.5">{c}</span>
              ))}
            </div>
            <div className="glass-strong mt-6 flex items-center gap-2 rounded-full p-1.5 pr-1.5 text-sm text-[#a49cb0]">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white">+</span>
              <span className="flex-1">¿Qué se te antoja?</span>
              <MiniOrb size={40} />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-16 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="glass rounded-[28px] p-6">
            <p className="text-3xl">{f.emoji}</p>
            <h3 className="mt-3 font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-[#6b6478]">{f.text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24">
        <h2 className="text-center text-3xl font-semibold tracking-tight text-[#3d3747]">Planes</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {Object.entries(PLANS).map(([key, p]) => (
            <div key={key} className={`rounded-[28px] p-6 ${key === "PRO" ? "bg-[var(--color-ink)] text-white" : "glass"}`}>
              <p className="text-sm opacity-70">{p.label}</p>
              <p className="mt-1 text-4xl font-semibold">${p.priceMonthly}<span className="text-base font-normal opacity-60">/mes</span></p>
              <ul className="mt-5 space-y-2 text-sm opacity-90">
                <li>✓ {p.aiMessagesPerMonth.toLocaleString("es-MX")} mensajes de IA al mes</li>
                <li>✓ Hasta {p.maxProducts.toLocaleString("es-MX")} platillos</li>
                <li>✓ {p.maxStaff} usuarios del equipo</li>
                <li>✓ Chat IA, cocina, mesas y reservas</li>
              </ul>
              <Link href="/signup" className={`btn mt-6 w-full ${key === "PRO" ? "btn-lime" : "btn-dark"}`}>Empezar</Link>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
