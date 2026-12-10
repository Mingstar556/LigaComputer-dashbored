import { isPhnomPenh } from "./cambodia";
import type { Order, PaymentMethod, Product } from "./types";

export function allowedPaymentMethods(city: string): PaymentMethod[] {
  return isPhnomPenh(city) ? ["COD", "KHQR"] : ["KHQR"];
}

export function resolvePaymentMethod(
  city: string,
  requested: PaymentMethod,
): PaymentMethod {
  const allowed = allowedPaymentMethods(city);
  return allowed.includes(requested) ? requested : "KHQR";
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function toKhr(usd: number, rate = 4050): number {
  return Math.round((usd * rate) / 100) * 100;
}

export function formatKhr(khr: number): string {
  return `${new Intl.NumberFormat("en-US").format(khr)} KHR`;
}

export function computeAnalytics(products: Product[], orders: Order[]) {
  const activeOrders = orders.filter((o) => o.status !== "Cancelled");
  const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalUsd, 0);
  const totalCost = activeOrders.reduce((sum, o) => sum + o.totalCost, 0);
  const totalProfit = totalRevenue - totalCost;
  const inventoryCostValue = products.reduce(
    (sum, p) => sum + p.costPrice * p.stock,
    0,
  );
  const inventoryRetailValue = products.reduce(
    (sum, p) => sum + p.sellPrice * p.stock,
    0,
  );
  const lowStockProducts = products.filter((p) => p.stock <= 5);
  const totalUnitsSold = activeOrders.reduce(
    (sum, o) => sum + o.items.reduce((s, item) => s + item.quantity, 0),
    0,
  );

  const byCategory = products.reduce<Record<string, { count: number; stock: number; retailValue: number }>>(
    (acc, p) => {
      if (!acc[p.category]) {
        acc[p.category] = { count: 0, stock: 0, retailValue: 0 };
      }
      acc[p.category].count += 1;
      acc[p.category].stock += p.stock;
      acc[p.category].retailValue += p.sellPrice * p.stock;
      return acc;
    },
    {},
  );

  return {
    totalRevenue,
    totalCost,
    totalProfit,
    marginPct: totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0,
    inventoryCostValue,
    inventoryRetailValue,
    lowStockCount: lowStockProducts.length,
    lowStockProducts,
    totalOrders: orders.length,
    activeOrdersCount: activeOrders.length,
    totalUnitsSold,
    byCategory,
  };
}
