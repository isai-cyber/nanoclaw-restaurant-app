/**
 * Prueba de integración del grafo LangGraph contra Postgres real, con un modelo
 * simulado que emite tool_calls (no consume la API de DeepSeek).
 * Requiere DATABASE_URL y haber corrido `npm run db:seed`.
 */
import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { ChatResult } from "@langchain/core/outputs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products, tenants, orders } from "@/db/schema";
import { runConcierge } from "@/agent/graph";
import { getCart, getOrCreateSession, updateCart } from "@/lib/restaurant";

type Step = (msgs: BaseMessage[]) => AIMessage;

class ScriptedModel extends BaseChatModel {
  constructor(private steps: Step[]) {
    super({});
  }
  _llmType() {
    return "scripted";
  }
  bindTools() {
    return this as never;
  }
  async _generate(messages: BaseMessage[]): Promise<ChatResult> {
    const step = this.steps.shift();
    if (!step) throw new Error("sin pasos");
    const message = step(messages);
    return { generations: [{ message, text: String(message.content) }] };
  }
}

const lastToolJson = (msgs: BaseMessage[]) => JSON.parse(String(msgs[msgs.length - 1].content));

async function tenant(slug: string) {
  const [t] = await db.select().from(tenants).where(eq(tenants.slug, slug));
  assert.ok(t, `falta el tenant ${slug} (corre npm run db:seed)`);
  return t;
}

test("el concierge busca, agrega al carrito y crea el pedido", async () => {
  const t = await tenant("demo-burger-pizza");
  const session = await getOrCreateSession(t.id, null);
  let pizzaId = "";

  const model = new ScriptedModel([
    () => new AIMessage({ content: "", tool_calls: [{ id: "1", name: "search_menu", args: { query: "pizza", maxPrepMinutes: 15 } }] }),
    (m) => {
      const data = lastToolJson(m);
      assert.ok(data.products.length > 0);
      pizzaId = data.products.find((p: { name: string }) => p.name === "Pepperoni Pizza").id;
      return new AIMessage({ content: "", tool_calls: [{ id: "2", name: "add_to_cart", args: { productId: pizzaId, quantity: 2 } }] });
    },
    (m) => {
      assert.equal(lastToolJson(m).cart.total, 51.18);
      return new AIMessage({
        content: "",
        tool_calls: [{ id: "3", name: "place_order", args: { customerName: "Ana", customerPhone: "5551234", fulfillment: "PICKUP" } }],
      });
    },
    () => new AIMessage("¡Pedido confirmado! 🍕"),
  ]);

  const r = await runConcierge({ tenant: t, sessionId: session.id, history: [], message: "pizza rápida", model });
  assert.equal(r.reply, "¡Pedido confirmado! 🍕");
  assert.ok(r.products.some((p) => p.id === pizzaId));
  assert.ok(r.orderId);
  const [o] = await db.select().from(orders).where(eq(orders.id, r.orderId!));
  assert.equal(o.tenantId, t.id);
  assert.equal(Number(o.total), 51.18);
  assert.equal((await getCart(t.id, session.id)).lines.length, 0, "el carrito se vacía tras pedir");
});

test("un restaurante no puede usar productos de otro (aislamiento multi-tenant)", async () => {
  const demo = await tenant("demo-burger-pizza");
  const sushi = await tenant("sushi-zen");
  const [sushiProduct] = await db.select().from(products).where(eq(products.tenantId, sushi.id)).limit(1);
  const session = await getOrCreateSession(demo.id, null);

  await assert.rejects(() => updateCart(demo.id, session.id, sushiProduct.id, 1), /no existe/);

  // Tampoco a través del agente: la herramienta devuelve error y el carrito sigue vacío.
  const model = new ScriptedModel([
    () => new AIMessage({ content: "", tool_calls: [{ id: "1", name: "add_to_cart", args: { productId: sushiProduct.id, quantity: 1 } }] }),
    (m) => {
      assert.match(lastToolJson(m).error, /no existe/);
      return new AIMessage("Ese platillo no está en nuestro menú.");
    },
  ]);
  await runConcierge({ tenant: demo, sessionId: session.id, history: [], message: "quiero sushi", model });
  assert.equal((await getCart(demo.id, session.id)).lines.length, 0);

  // La sesión de un restaurante no es accesible desde otro: se crea una nueva.
  const other = await getOrCreateSession(sushi.id, session.id);
  assert.notEqual(other.id, session.id);
});

test("la búsqueda sólo devuelve el menú del propio restaurante", async () => {
  const sushi = await tenant("sushi-zen");
  const model = new ScriptedModel([
    () => new AIMessage({ content: "", tool_calls: [{ id: "1", name: "search_menu", args: { query: "pizza" } }] }),
    () => new AIMessage("No tenemos pizza, pero el Dragon Roll es increíble."),
  ]);
  const session = await getOrCreateSession(sushi.id, null);
  const r = await runConcierge({ tenant: sushi, sessionId: session.id, history: [], message: "pizza", model });
  assert.equal(r.products.length, 0);
});

after(async () => {
  // cierra el pool para que el proceso termine
  const { sql } = await import("drizzle-orm");
  await db.execute(sql`select 1`);
  process.exit(0);
});
