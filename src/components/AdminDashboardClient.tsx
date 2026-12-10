"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  ExternalLink,
  LogOut,
  Moon,
  Package,
  Pencil,
  Plus,
  Save,
  Settings,
  ShoppingBag,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useStore } from "@/components/ThemeProvider";
import { formatUsd } from "@/lib/store-rules";
import {
  CATEGORIES,
  type Category,
  type Order,
  type OrderStatus,
  type Product,
  type StoreConfig,
} from "@/lib/types";

type Tab = "analytics" | "products" | "storefront" | "orders";

interface AnalyticsData {
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  marginPct: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  lowStockCount: number;
  lowStockProducts: Product[];
  totalOrders: number;
  activeOrdersCount: number;
  totalUnitsSold: number;
  byCategory: Record<string, { count: number; stock: number; retailValue: number }>;
}

const PRESET_IMAGES = [
  { label: "PC Tower", path: "/products/pc-tower.svg" },
  { label: "Mini PC", path: "/products/mini-pc.svg" },
  { label: "RTX GPU", path: "/products/gpu-card.svg" },
  { label: "NVMe SSD", path: "/products/nvme-ssd.svg" },
  { label: "DDR5 RAM", path: "/products/ram-kit.svg" },
  { label: "Keyboard", path: "/products/mech-keyboard.svg" },
  { label: "Mouse", path: "/products/pro-mouse.svg" },
  { label: "Monitor", path: "/products/gaming-monitor.svg" },
  { label: "Wi-Fi Router", path: "/products/wifi-router.svg" },
  { label: "PoE Switch", path: "/products/network-switch.svg" },
  { label: "Ink Printer", path: "/products/printer-tank.svg" },
  { label: "Laser Printer", path: "/products/laser-printer.svg" },
  { label: "Windows Key", path: "/products/software-win.svg" },
  { label: "Office 365", path: "/products/software-office.svg" },
  { label: "Security", path: "/products/software-sec.svg" },
];

const EMPTY_FORM: Partial<Product> = {
  title: "",
  sku: "",
  category: "Accessories",
  costPrice: 0,
  sellPrice: 0,
  stock: 10,
  image: "/products/pc-tower.svg",
  badge: "",
  featured: true,
  active: true,
  specs: "",
  description: "",
  aspectRatio: "square",
};

export function AdminDashboardClient({
  initialProducts,
  initialConfig,
  initialOrders,
  initialAnalytics,
}: {
  initialProducts: Product[];
  initialConfig: StoreConfig;
  initialOrders: Order[];
  initialAnalytics: AnalyticsData;
}) {
  const router = useRouter();
  const { theme, toggleTheme, refreshStore } = useStore();

  const [tab, setTab] = useState<Tab>("analytics");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [config, setConfig] = useState<StoreConfig>(initialConfig);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [analytics, setAnalytics] = useState<AnalyticsData>(initialAnalytics);
  const [search, setSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const reloadAdminData = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as {
      products: Product[];
      storeConfig: StoreConfig;
      orders: Order[];
      analytics: AnalyticsData;
    };
    setProducts(data.products);
    setConfig(data.storeConfig);
    setOrders(data.orders);
    setAnalytics(data.analytics);
    await refreshStore();
  };

  const handleLogout = async () => {
    await fetch("/api/login", { method: "DELETE" });
    router.push("/login");
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, search]);

  const handleQuickUpdate = async (id: string, patch: Partial<Product>) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await reloadAdminData();
      flash("Updated product");
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      await reloadAdminData();
      flash("Deleted product");
    }
  };

  const handleSaveProductModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingProduct.id);
      const url = isEdit
        ? `/api/admin/products/${editingProduct.id}`
        : "/api/admin/products";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingProduct),
      });
      if (res.ok) {
        setEditingProduct(null);
        await reloadAdminData();
        flash(isEdit ? "Product saved" : "Product uploaded to storefront");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditingProduct((prev) =>
          prev ? { ...prev, image: reader.result as string } : prev,
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (res.ok) {
        await reloadAdminData();
        flash("Storefront settings published");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleCategoryEnabled = (cat: Category) => {
    setConfig((prev) => {
      const exists = prev.enabledCategories.includes(cat);
      const next = exists
        ? prev.enabledCategories.filter((c) => c !== cat)
        : [...prev.enabledCategories, cat];
      return {
        ...prev,
        enabledCategories: next.length > 0 ? next : [cat],
      };
    });
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await reloadAdminData();
      flash(`Order marked ${status}`);
    }
  };

  const maxCategoryValue = Math.max(
    1,
    ...Object.values(analytics.byCategory).map((c) => c.retailValue),
  );

  return (
    <div className="min-h-[100dvh] pb-16">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 glass-chrome border-x-0 border-t-0">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/images/liga-logo.jpg"
              alt="Liga computer"
              className="w-9 h-9 rounded-xl object-cover border shrink-0"
              style={{ borderColor: "var(--border)" }}
            />
            <div className="min-w-0">
              <div className="text-sm font-black truncate">
                Liga Admin Console
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--ink-muted)" }}>
                Inventory Â· Margins Â· Storefront CMS
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="pressable h-9 px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Preview Store</span>
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="pressable w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
              }}
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4 text-purple-300" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="pressable h-9 px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-red-500"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "analytics", label: "Analytics", icon: BarChart3 },
              {
                id: "products",
                label: `Products (${products.length})`,
                icon: Package,
              },
              { id: "storefront", label: "Storefront Editor", icon: Settings },
              {
                id: "orders",
                label: `Orders (${orders.length})`,
                icon: ShoppingBag,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="pressable shrink-0 h-10 px-4 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border cursor-pointer"
                style={
                  active
                    ? {
                        background: "var(--accent-bg)",
                        color: "var(--accent-ink)",
                        borderColor: "transparent",
                      }
                    : {
                        background: "var(--surface)",
                        color: "var(--ink)",
                        borderColor: "var(--border)",
                      }
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {statusMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-full text-xs font-bold accent-gradient-btn shadow-xl"
        >
          {statusMsg}
        </div>
      )}

      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* ANALYTICS TAB */}
        {tab === "analytics" && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Sales Revenue
                </div>
                <div className="text-2xl font-black mt-1 accent-gradient-text">
                  {formatUsd(analytics.totalRevenue)}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  {analytics.activeOrdersCount} active orders Â· {analytics.totalUnitsSold} units
                </div>
              </div>

              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Net Profit (Sell âˆ’ Cost)
                </div>
                <div className="text-2xl font-black mt-1 text-emerald-500">
                  {formatUsd(analytics.totalProfit)}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  {analytics.marginPct}% gross margin
                </div>
              </div>

              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Stock Value (Sell / Cost)
                </div>
                <div className="text-2xl font-black mt-1">
                  {formatUsd(analytics.inventoryRetailValue)}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  Cost basis: {formatUsd(analytics.inventoryCostValue)}
                </div>
              </div>

              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Low Stock Alerts (â‰¤ 5)
                </div>
                <div className="text-2xl font-black mt-1 text-amber-500">
                  {analytics.lowStockCount}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  Items needing restock
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="surface-card rounded-3xl p-5 space-y-3">
                <h2 className="text-sm sm:text-base font-extrabold">
                  Inventory Retail Value by Category
                </h2>
                <div className="space-y-3">
                  {Object.entries(analytics.byCategory).map(([cat, info]) => {
                    const pct = Math.round(
                      (info.retailValue / maxCategoryValue) * 100,
                    );
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span>
                            {cat} ({info.count} SKUs Â· {info.stock} units)
                          </span>
                          <span>{formatUsd(info.retailValue)}</span>
                        </div>
                        <div
                          className="h-2.5 rounded-full overflow-hidden"
                          style={{ background: "var(--surface)" }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: "var(--accent-bg)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="surface-card rounded-3xl p-5 space-y-3">
                <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Restock Watchlist</span>
                </h2>
                {analytics.lowStockProducts.length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                    All products have more than 5 units in stock.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analytics.lowStockProducts.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-2xl p-3 border flex items-center justify-between gap-2 text-xs"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                        }}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{p.title}</div>
                          <div style={{ color: "var(--ink-muted)" }}>
                            Cost {formatUsd(p.costPrice)} Â· Sell{" "}
                            {formatUsd(p.sellPrice)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickUpdate(p.id, { stock: p.stock + 10 })
                          }
                          className="pressable shrink-0 h-9 px-3 rounded-xl accent-gradient-btn font-bold cursor-pointer"
                        >
                          {p.stock} left (+10)
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* PRODUCTS TAB (Cost, Sell, Stock, Upload, Edit, Delete) */}
        {tab === "products" && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by product name, SKU, or category..."
                className="surface-card flex-1 h-11 px-4 rounded-full outline-none text-base"
              />
              <button
                type="button"
                onClick={() => setEditingProduct({ ...EMPTY_FORM })}
                className="pressable accent-gradient-btn h-11 px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Upload Product</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredProducts.map((p) => {
                const profit = p.sellPrice - p.costPrice;
                return (
                  <div
                    key={p.id}
                    className="surface-card rounded-3xl p-4 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={p.image}
                        alt={p.title}
                        className="w-16 h-16 rounded-2xl object-cover border shrink-0"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              background: "var(--accent-soft)",
                              color: "var(--accent)",
                            }}
                          >
                            {p.category}
                          </span>
                          <span
                            className="text-[10px] font-semibold"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {p.sku}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold line-clamp-1 mt-1">
                          {p.title}
                        </h3>
                        <div className="text-xs font-bold text-emerald-500 mt-0.5">
                          Profit: {formatUsd(profit)} / unit
                        </div>
                      </div>
                    </div>

                    {/* Quick inline Cost / Sell / Stock controls */}
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="block font-semibold" style={{ color: "var(--ink-muted)" }}>
                          Cost ($)
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          defaultValue={p.costPrice}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== p.costPrice) {
                              void handleQuickUpdate(p.id, { costPrice: val });
                            }
                          }}
                          className="w-full h-10 px-2.5 rounded-xl border font-bold"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="block font-semibold" style={{ color: "var(--ink-muted)" }}>
                          Sell ($)
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          defaultValue={p.sellPrice}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== p.sellPrice) {
                              void handleQuickUpdate(p.id, { sellPrice: val });
                            }
                          }}
                          className="w-full h-10 px-2.5 rounded-xl border font-bold"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="block font-semibold" style={{ color: "var(--ink-muted)" }}>
                          Stock
                        </span>
                        <input
                          type="number"
                          min={0}
                          defaultValue={p.stock}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== p.stock) {
                              void handleQuickUpdate(p.id, { stock: val });
                            }
                          }}
                          className="w-full h-10 px-2.5 rounded-xl border font-bold"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickUpdate(p.id, { active: !p.active })
                          }
                          className="pressable h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer"
                          style={{
                            background: p.active
                              ? "var(--accent-soft)"
                              : "var(--surface)",
                            borderColor: "var(--border)",
                            color: p.active
                              ? "var(--accent)"
                              : "var(--ink-muted)",
                          }}
                        >
                          {p.active ? "Live on Store" : "Hidden"}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingProduct({ ...p })}
                          className="pressable h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="pressable w-9 h-9 rounded-xl border flex items-center justify-center text-red-500 cursor-pointer"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* STOREFRONT CMS EDITOR TAB */}
        {tab === "storefront" && (
          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="surface-card rounded-3xl p-5 space-y-4">
              <h2 className="text-base font-black">Brand & Hero Content</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-bold">
                  <span>Store Name</span>
                  <input
                    type="text"
                    value={config.storeName}
                    onChange={(e) =>
                      setConfig({ ...config, storeName: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>Tagline</span>
                  <input
                    type="text"
                    value={config.tagline}
                    onChange={(e) =>
                      setConfig({ ...config, tagline: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-bold">
                  <span>Announcement Bar Text</span>
                  <input
                    type="text"
                    value={config.announcement}
                    onChange={(e) =>
                      setConfig({ ...config, announcement: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <div className="flex items-end gap-3">
                  <label className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={config.announcementEnabled}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          announcementEnabled: e.target.checked,
                        })
                      }
                    />
                    <span>Show Announcement Bar</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-bold">
                  <span>Hero Badge</span>
                  <input
                    type="text"
                    value={config.heroBadge}
                    onChange={(e) =>
                      setConfig({ ...config, heroBadge: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>Hero CTA Button</span>
                  <input
                    type="text"
                    value={config.heroCta}
                    onChange={(e) =>
                      setConfig({ ...config, heroCta: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-bold">
                <span>Hero Headline</span>
                <input
                  type="text"
                  value={config.heroTitle}
                  onChange={(e) =>
                    setConfig({ ...config, heroTitle: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-medium"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>

              <label className="block space-y-1 text-xs font-bold">
                <span>Hero Subtitle</span>
                <textarea
                  rows={2}
                  value={config.heroSubtitle}
                  onChange={(e) =>
                    setConfig({ ...config, heroSubtitle: e.target.value })
                  }
                  className="w-full p-3 rounded-xl border font-medium"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>
            </div>

            <div className="surface-card rounded-3xl p-5 space-y-4">
              <h2 className="text-base font-black">
                Categories, Customer Service & KHQR Settings
              </h2>

              <div className="space-y-2">
                <div className="text-xs font-bold">Visible Categories</div>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const on = config.enabledCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategoryEnabled(cat)}
                        className="pressable h-10 px-4 rounded-full text-xs font-bold border cursor-pointer"
                        style={
                          on
                            ? {
                                background: "var(--accent-bg)",
                                color: "var(--accent-ink)",
                                borderColor: "transparent",
                              }
                            : {
                                background: "var(--surface)",
                                borderColor: "var(--border)",
                                color: "var(--ink-muted)",
                              }
                        }
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-bold">
                  <span>Support Phone</span>
                  <input
                    type="text"
                    value={config.supportPhone}
                    onChange={(e) =>
                      setConfig({ ...config, supportPhone: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>Telegram Handle</span>
                  <input
                    type="text"
                    value={config.supportTelegram}
                    onChange={(e) =>
                      setConfig({ ...config, supportTelegram: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>Default Theme</span>
                  <select
                    value={config.defaultTheme}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        defaultTheme: e.target.value as "light" | "dark",
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-bold"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <option value="light">Light (White / Black / Orange)</option>
                    <option value="dark">Dark (Black / White / Purple)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-bold">
                  <span>KHQR Merchant Name</span>
                  <input
                    type="text"
                    value={config.khqrMerchantName}
                    onChange={(e) =>
                      setConfig({ ...config, khqrMerchantName: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>KHQR Bank Info</span>
                  <input
                    type="text"
                    value={config.khqrAccountId}
                    onChange={(e) =>
                      setConfig({ ...config, khqrAccountId: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-medium"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>USD â†’ KHR Rate</span>
                  <input
                    type="number"
                    value={config.khqrExchangeRate}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        khqrExchangeRate: Number(e.target.value) || 4050,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border font-bold"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="pressable accent-gradient-btn h-12 px-6 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save & Publish to Storefront"}</span>
            </button>
          </form>
        )}

        {/* ORDERS TAB */}
        {tab === "orders" && (
          <section className="space-y-3">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="surface-card rounded-3xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black">{ord.orderCode}</div>
                    <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                      {ord.customerName} Â· {ord.telegramOrPhone} Â·{" "}
                      <strong>{ord.city}</strong>
                    </div>
                    <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                      {ord.address}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="px-3 py-1 rounded-full text-xs font-bold"
                      style={{
                        background: "var(--accent-soft)",
                        color: "var(--accent)",
                      }}
                    >
                      {ord.paymentMethod}
                    </span>

                    <select
                      value={ord.status}
                      onChange={(e) =>
                        handleOrderStatus(ord.id, e.target.value as OrderStatus)
                      }
                      aria-label={`Status for ${ord.orderCode}`}
                      className="h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                      }}
                    >
                      {(
                        [
                          "Pending",
                          "Paid",
                          "Confirmed",
                          "Shipped",
                          "Cancelled",
                        ] as OrderStatus[]
                      ).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div
                  className="rounded-2xl p-3 border text-xs space-y-1"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  {ord.items.map((item) => (
                    <div
                      key={`${ord.id}-${item.productId}`}
                      className="flex justify-between"
                    >
                      <span>
                        {item.quantity}Ã— {item.title}
                      </span>
                      <span className="font-bold">
                        {formatUsd(item.sellPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div
                    className="pt-2 mt-1 border-t flex justify-between font-black"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <span>
                      Profit: {formatUsd(ord.totalUsd - ord.totalCost)}
                    </span>
                    <span className="accent-gradient-text">
                      Total: {formatUsd(ord.totalUsd)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>

      {/* Product Upload / Edit Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProductModal}
            className="modal-sheet-enter surface-card w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">
                {editingProduct.id ? "Edit Product" : "Upload New Product"}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="pressable w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
                style={{ borderColor: "var(--border)" }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block space-y-1 text-xs font-bold">
              <span>Product Title</span>
              <input
                type="text"
                required
                value={editingProduct.title || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, title: e.target.value })
                }
                className="w-full h-11 px-3 rounded-xl border font-medium"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-bold">
                <span>Category</span>
                <select
                  value={editingProduct.category || "Accessories"}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      category: e.target.value as Category,
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-bold">
                <span>SKU</span>
                <input
                  type="text"
                  value={editingProduct.sku || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, sku: e.target.value })
                  }
                  placeholder="LC-NEW-01"
                  className="w-full h-11 px-3 rounded-xl border font-medium"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="space-y-1 text-xs font-bold">
                <span>Cost ($)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={editingProduct.costPrice ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      costPrice: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>

              <label className="space-y-1 text-xs font-bold">
                <span>Sell ($)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={editingProduct.sellPrice ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      sellPrice: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>

              <label className="space-y-1 text-xs font-bold">
                <span>Stock</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingProduct.stock ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stock: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-bold">
                <span>Preset Visual</span>
                <select
                  value={
                    PRESET_IMAGES.some((i) => i.path === editingProduct.image)
                      ? editingProduct.image
                      : ""
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setEditingProduct({
                        ...editingProduct,
                        image: e.target.value,
                      });
                    }
                  }}
                  className="w-full h-11 px-3 rounded-xl border font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  <option value="">Custom upload / URL</option>
                  {PRESET_IMAGES.map((img) => (
                    <option key={img.path} value={img.path}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-bold">
                <span>Upload Photo</span>
                <span
                  className="h-11 px-3 rounded-xl border flex items-center gap-2 cursor-pointer"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  <Upload className="w-4 h-4" />
                  <span>Choose Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFile}
                    className="hidden"
                  />
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-bold">
                <span>Badge (Optional)</span>
                <input
                  type="text"
                  value={editingProduct.badge || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, badge: e.target.value })
                  }
                  placeholder="Hot, New, 180Hz"
                  className="w-full h-11 px-3 rounded-xl border font-medium"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>

              <label className="space-y-1 text-xs font-bold">
                <span>Card Ratio (Taobao Stagger)</span>
                <select
                  value={editingProduct.aspectRatio || "square"}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      aspectRatio: e.target.value as
                        | "tall"
                        | "square"
                        | "portrait",
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  <option value="square">Square (1:1)</option>
                  <option value="portrait">Portrait (4:5)</option>
                  <option value="tall">Tall (3:4)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-bold">
              <span>Key Specs</span>
              <input
                type="text"
                value={editingProduct.specs || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, specs: e.target.value })
                }
                placeholder="CPU Â· RAM Â· Storage Â· Warranty"
                className="w-full h-11 px-3 rounded-xl border font-medium"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              />
            </label>

            <label className="block space-y-1 text-xs font-bold">
              <span>Description</span>
              <textarea
                rows={2}
                value={editingProduct.description || ""}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    description: e.target.value,
                  })
                }
                className="w-full p-3 rounded-xl border font-medium"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="pressable accent-gradient-btn w-full h-12 rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingProduct.id
                  ? "Save Changes"
                  : "Upload Product"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

