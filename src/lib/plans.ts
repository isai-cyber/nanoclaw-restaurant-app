import type { Plan } from "@/db/schema";

export type PlanLimits = {
  label: string;
  priceMonthly: number;
  aiMessagesPerMonth: number;
  maxProducts: number;
  maxStaff: number;
};

/** Límites de cada plan del SaaS. El super admin asigna el plan a cada restaurante. */
export const PLANS: Record<Plan, PlanLimits> = {
  FREE: { label: "Free", priceMonthly: 0, aiMessagesPerMonth: 300, maxProducts: 25, maxStaff: 2 },
  PRO: { label: "Pro", priceMonthly: 29, aiMessagesPerMonth: 5000, maxProducts: 250, maxStaff: 10 },
  BUSINESS: { label: "Business", priceMonthly: 99, aiMessagesPerMonth: 50000, maxProducts: 5000, maxStaff: 100 },
};

export const currentMonth = () => new Date().toISOString().slice(0, 7);
