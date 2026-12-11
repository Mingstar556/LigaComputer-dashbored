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

export function effectivePrice(
  product: Pick<Product, "sellPrice" | "discountPct">,
): number {
  const pct = Math.min(90, Math.max(0, Number(product.discountPct) || 0));
  if (pct <= 0) return product.sellPrice;
  return Math.round(product.sellPrice * (1 - pct / 100) * 100) / 100;
}

export function computeAnalytics(products: Product[], orders: Order[]) {
  const activeOrders = orders.filter(
    (o) =>
      o.status === "Confirmed" ||
      o.status === "Shipped" ||
      o.status === "Delivered",
  );
  const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalUsd, 0);
  const totalCost = activeOrders.reduce((sum, o) => sum + o.totalCost, 0);
  const totalProfit = totalRevenue - totalCost;
  const inventoryCostValue = products.reduce(
    (sum, p) => sum + p.costPrice * p.stock,
    0,
  );
  const inventoryRetailValue = products.reduce(
    (sum, p) => sum + effectivePrice(p) * p.stock,
    0,
  );
  const lowStockProducts = products.filter((p) => p.stock <= 5);
  const totalUnitsSold = activeOrders.reduce(
    (sum, o) => sum + o.items.reduce((s, item) => s + item.quantity, 0),
    0,
  );

  const byCategory = products.reduce<
    Record<string, { count: number; stock: number; retailValue: number }>
  >((acc, p) => {
    if (!acc[p.category]) {
      acc[p.category] = { count: 0, stock: 0, retailValue: 0 };
    }
    acc[p.category].count += 1;
    acc[p.category].stock += p.stock;
    acc[p.category].retailValue += effectivePrice(p) * p.stock;
    return acc;
  }, {});

  const productCatMap = new Map(products.map((p) => [p.id, p.category]));
  const salesByCategory: Record<
    string,
    { units: number; revenue: number; profit: number }
  > = {};
  for (const ord of activeOrders) {
    for (const item of ord.items) {
      const cat = productCatMap.get(item.productId) || "Other";
      if (!salesByCategory[cat]) {
        salesByCategory[cat] = { units: 0, revenue: 0, profit: 0 };
      }
      salesByCategory[cat].units += item.quantity;
      salesByCategory[cat].revenue += item.sellPrice * item.quantity;
      salesByCategory[cat].profit +=
        (item.sellPrice - item.costPrice) * item.quantity;
    }
  }

  let topSellingCategory: {
    category: string;
    units: number;
    revenue: number;
  } | null = null;
  for (const [category, stats] of Object.entries(salesByCategory)) {
    if (
      !topSellingCategory ||
      stats.units > topSellingCategory.units ||
      (stats.units === topSellingCategory.units &&
        stats.revenue > topSellingCategory.revenue)
    ) {
      topSellingCategory = {
        category,
        units: stats.units,
        revenue: stats.revenue,
      };
    }
  }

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
    salesByCategory,
    topSellingCategory,
  };
}
