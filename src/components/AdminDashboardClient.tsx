"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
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
import { computeAnalytics, effectivePrice, formatUsd } from "@/lib/store-rules";
import {
  DEFAULT_CATEGORIES,
  type Category,
  type DiscountCode,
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
  salesByCategory: Record<string, { units: number; revenue: number; profit: number }>;
  topSellingCategory: { category: string; units: number; revenue: number } | null;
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
  discountPct: 0,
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
  initialTab = "analytics",
  initialProducts,
  initialConfig,
  initialOrders,
  initialDiscounts,
  initialAnalytics,
}: {
  initialTab?: Tab;
  initialProducts: Product[];
  initialConfig: StoreConfig;
  initialOrders: Order[];
  initialDiscounts: DiscountCode[];
  initialAnalytics: AnalyticsData;
}) {
  const router = useRouter();
  const { theme, toggleTheme, refreshStore } = useStore();

  const [tab, setTab] = useState<Tab>(initialTab);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [config, setConfig] = useState<StoreConfig>(initialConfig);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [discounts, setDiscounts] = useState<DiscountCode[]>(initialDiscounts);
  const [analytics, setAnalytics] = useState<AnalyticsData>(initialAnalytics);
  const [search, setSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [renamingCat, setRenamingCat] = useState<{ from: string; to: string } | null>(null);
  const [newDiscount, setNewDiscount] = useState<{
    code: string;
    type: "percent" | "fixed";
    value: number;
  }>({ code: "", type: "percent", value: 10 });
  const [analyticsRange, setAnalyticsRange] = useState<
    "all" | "today" | "7d" | "30d"
  >("all");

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
      discounts?: DiscountCode[];
      analytics: AnalyticsData;
    };
    setProducts(data.products);
    setConfig(data.storeConfig);
    setOrders(data.orders);
    if (data.discounts) setDiscounts(data.discounts);
    setAnalytics(data.analytics);
    await refreshStore();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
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
    setModalError(null);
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
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        setEditingProduct(null);
        await reloadAdminData();
        flash(isEdit ? "Product saved" : "Product uploaded to storefront");
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        const msg = err.error || `Upload failed (${res.status})`;
        setModalError(msg);
        flash(msg);
      }
    } catch {
      const msg = "Network error while uploading product";
      setModalError(msg);
      flash(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadingImage(false);
      flash("Could not read image file");
    };
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        setUploadingImage(false);
        return;
      }
      const img = new Image();
      img.onerror = () => {
        setEditingProduct((prev) =>
          prev ? { ...prev, image: dataUrl } : prev,
        );
        setUploadingImage(false);
      };
      img.onload = () => {
        try {
          const maxDim = 640;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const compressed = canvas.toDataURL("image/jpeg", 0.72);
            setEditingProduct((prev) =>
              prev ? { ...prev, image: compressed } : prev,
            );
            return;
          }
          setEditingProduct((prev) =>
            prev ? { ...prev, image: dataUrl } : prev,
          );
        } finally {
          setUploadingImage(false);
        }
      };
      img.src = dataUrl;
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

  const allCategories = useMemo(
    () =>
      config.categories && config.categories.length > 0
        ? config.categories
        : [...DEFAULT_CATEGORIES],
    [config.categories],
  );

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

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name || allCategories.includes(name)) return;
    setConfig((prev) => ({
      ...prev,
      categories: [...allCategories, name],
      enabledCategories: [...prev.enabledCategories, name],
    }));
    setNewCategoryName("");
    flash(`Added category "${name}" (click Save to publish)`);
  };

  const handleRenameCategory = async () => {
    if (!renamingCat) return;
    const to = renamingCat.to.trim();
    if (!to || to === renamingCat.from) {
      setRenamingCat(null);
      return;
    }
    const nextCats = allCategories.map((c) => (c === renamingCat.from ? to : c));
    const nextEnabled = config.enabledCategories.map((c) =>
      c === renamingCat.from ? to : c,
    );
    const res = await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categories: nextCats,
        enabledCategories: nextEnabled,
        renameCategory: { from: renamingCat.from, to },
      }),
    });
    setRenamingCat(null);
    if (res.ok) {
      await reloadAdminData();
      flash(`Renamed category to "${to}"`);
    }
  };

  const handleDeleteCategory = (cat: Category) => {
    if (allCategories.length <= 1) return;
    const nextCats = allCategories.filter((c) => c !== cat);
    const nextEnabled = config.enabledCategories.filter((c) => c !== cat);
    setConfig((prev) => ({
      ...prev,
      categories: nextCats,
      enabledCategories: nextEnabled.length > 0 ? nextEnabled : [nextCats[0]],
    }));
  };

  const handleAddDiscount = async () => {
    if (!newDiscount.code.trim() || newDiscount.value <= 0) return;
    const res = await fetch("/api/admin/discounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newDiscount, active: true }),
    });
    if (res.ok) {
      setNewDiscount({ code: "", type: "percent", value: 10 });
      await reloadAdminData();
      flash("Discount code saved");
    }
  };

  const handleToggleDiscount = async (id: string, active: boolean) => {
    const res = await fetch("/api/admin/discounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, active }),
    });
    if (res.ok) await reloadAdminData();
  };

  const handleDeleteDiscount = async (id: string) => {
    const res = await fetch(`/api/admin/discounts?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await reloadAdminData();
      flash("Discount code removed");
    }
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
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      flash(err.error || "Could not update order");
    }
  };

  const displayedAnalytics = useMemo(() => {
    const resetMs = config.analyticsResetAt
      ? new Date(config.analyticsResetAt).getTime()
      : 0;
    const now = Date.now();
    const rangeMs =
      analyticsRange === "today"
        ? new Date().setHours(0, 0, 0, 0)
        : analyticsRange === "7d"
          ? now - 7 * 86400000
          : analyticsRange === "30d"
            ? now - 30 * 86400000
            : 0;
    const cutoff = Math.max(resetMs, rangeMs);
    const filtered =
      cutoff > 0
        ? orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff)
        : orders;
    return computeAnalytics(products, filtered);
  }, [products, orders, config.analyticsResetAt, analyticsRange]);

  const handleResetAnalytics = async () => {
    const res = await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analyticsResetAt: new Date().toISOString() }),
    });
    if (res.ok) {
      await reloadAdminData();
      flash("Analytics reset to now");
    }
  };

  const maxCategoryValue = Math.max(
    1,
    ...Object.values(displayedAnalytics.byCategory).map((c) => c.retailValue),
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
                Inventory · Margins · Storefront CMS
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
              { id: "analytics", href: "/analytics", label: "Analytics", icon: BarChart3 },
              {
                id: "products",
                href: "/products",
                label: `Products (${products.length})`,
                icon: Package,
              },
              { id: "storefront", href: "/storefront", label: "Storefront Editor", icon: Settings },
              {
                id: "orders",
                href: "/orders",
                label: `Orders (${orders.length})`,
                icon: ShoppingBag,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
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
              </Link>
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
        {displayedAnalytics.lowStockCount > 0 && (
          <div
            role="alert"
            className="rounded-2xl px-4 py-3 border border-red-500/40 bg-red-500/10 text-red-500 text-xs sm:text-sm font-bold flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Low Stock Alert: {displayedAnalytics.lowStockCount} product
                {displayedAnalytics.lowStockCount === 1 ? "" : "s"} below 3 units!
              </span>
            </span>
            <span className="text-[11px] font-black uppercase">Restock Needed</span>
          </div>
        )}
        {/* ANALYTICS TAB */}
        {tab === "analytics" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All Time" },
                    { id: "today", label: "Today" },
                    { id: "7d", label: "7 Days" },
                    { id: "30d", label: "30 Days" },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAnalyticsRange(r.id)}
                    className="pressable h-9 px-3 rounded-full text-xs font-bold border cursor-pointer"
                    style={
                      analyticsRange === r.id
                        ? {
                            background: "var(--accent-bg)",
                            color: "var(--accent-ink)",
                            borderColor: "transparent",
                          }
                        : {
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                            color: "var(--ink)",
                          }
                    }
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleResetAnalytics}
                className="pressable h-9 px-3.5 rounded-full border text-xs font-bold text-red-500 cursor-pointer"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              >
                Reset Analytics
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Sales Revenue
                </div>
                <div className="text-2xl font-black mt-1 accent-gradient-text">
                  {formatUsd(displayedAnalytics.totalRevenue)}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  {displayedAnalytics.activeOrdersCount} active orders · {displayedAnalytics.totalUnitsSold} units
                </div>
              </div>

              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Net Profit (Sell − Cost)
                </div>
                <div className="text-2xl font-black mt-1 text-emerald-500">
                  {formatUsd(displayedAnalytics.totalProfit)}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  {displayedAnalytics.marginPct}% gross margin
                </div>
              </div>

              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Top Selling Category
                </div>
                <div className="text-lg sm:text-xl font-black mt-1 truncate accent-gradient-text">
                  {displayedAnalytics.topSellingCategory
                    ? displayedAnalytics.topSellingCategory.category
                    : "No sales yet"}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  {displayedAnalytics.topSellingCategory
                    ? `${displayedAnalytics.topSellingCategory.units} sold · ${formatUsd(displayedAnalytics.topSellingCategory.revenue)}`
                    : `Stock value: ${formatUsd(displayedAnalytics.inventoryRetailValue)}`}
                </div>
              </div>

              <div className="surface-card rounded-3xl p-4">
                <div className="text-xs font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Low Stock Alerts (&lt; 3)
                </div>
                <div
                  className={`text-2xl font-black mt-1 ${
                    displayedAnalytics.lowStockCount > 0 ? "text-red-500" : "text-emerald-500"
                  }`}
                >
                  {displayedAnalytics.lowStockCount}
                </div>
                <div className="text-[11px] mt-1" style={{ color: "var(--ink-muted)" }}>
                  Items needing restock
                </div>
              </div>
            </div>

            {/* Revenue & Profit Graph */}
            <div className="surface-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold">
                  Revenue &amp; Profit Graph
                </h2>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: "var(--accent-bg)" }} />
                    Revenue
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-500">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                    Profit
                  </span>
                </div>
              </div>
              {Object.keys(displayedAnalytics.salesByCategory || {}).length === 0 ? (
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  No confirmed sales in this period yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(() => {
                    const entries = Object.entries(displayedAnalytics.salesByCategory);
                    const maxRev = Math.max(1, ...entries.map(([, s]) => s.revenue));
                    return entries.map(([cat, s]) => (
                      <div key={cat} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span>{cat} ({s.units} sold)</span>
                          <span>
                            {formatUsd(s.revenue)} ·{" "}
                            <span className="text-emerald-500">+{formatUsd(s.profit)}</span>
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--surface)" }}>
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.round((s.revenue / maxRev) * 100)}%`,
                                background: "var(--accent-bg)",
                              }}
                            />
                          </div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--surface)" }}>
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{
                                width: `${Math.max(0, Math.round((s.profit / maxRev) * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="surface-card rounded-3xl p-5 space-y-3">
                <h2 className="text-sm sm:text-base font-extrabold">
                  Inventory Retail Value by Category
                </h2>
                <div className="space-y-3">
                  {Object.entries(displayedAnalytics.byCategory).map(([cat, info]) => {
                    const pct = Math.round(
                      (info.retailValue / maxCategoryValue) * 100,
                    );
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span>
                            {cat} ({info.count} SKUs · {info.stock} units
                            {displayedAnalytics.salesByCategory?.[cat]
                              ? ` · ${displayedAnalytics.salesByCategory[cat].units} sold`
                              : ""}
                            )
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
                <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-2 text-red-500">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <span>Restock Watchlist (&lt; 3)</span>
                </h2>
                {displayedAnalytics.lowStockProducts.length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                    All products have 3 or more units in stock.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {displayedAnalytics.lowStockProducts.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-2xl p-3 border border-red-500/30 flex items-center justify-between gap-2 text-xs"
                        style={{
                          background: "var(--surface)",
                        }}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate text-red-500">{p.title}</div>
                          <div style={{ color: "var(--ink-muted)" }}>
                            Cost {formatUsd(p.costPrice)} · Sell{" "}
                            {formatUsd(p.sellPrice)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickUpdate(p.id, { stock: p.stock + 10 })
                          }
                          className="pressable shrink-0 h-9 px-3 rounded-xl bg-red-500 text-white font-bold cursor-pointer"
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
                onClick={() => {
                  setModalError(null);
                  setEditingProduct({
                    ...EMPTY_FORM,
                    category: allCategories[0] || "Accessories",
                  });
                }}
                className="pressable accent-gradient-btn h-11 px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Upload Product</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {filteredProducts.map((p) => {
                const netSell = effectivePrice(p);
                const profit = netSell - p.costPrice;
                return (
                  <div
                    key={p.id}
                    className="surface-card rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                      <img
                        src={p.image}
                        alt={p.title}
                        className="w-full sm:w-14 aspect-square sm:h-14 rounded-xl object-cover border shrink-0"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span
                            className="inline-block text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-full"
                            style={{
                              background: "var(--accent-soft)",
                              color: "var(--accent)",
                            }}
                          >
                            {p.category}
                          </span>
                          {p.discountPct ? (
                            <span className="inline-block text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                              -{p.discountPct}%
                            </span>
                          ) : null}
                        </div>
                        <h3 className="text-xs sm:text-sm font-extrabold line-clamp-2 mt-1 leading-tight">
                          {p.title}
                        </h3>
                        <div className="text-[11px] font-bold text-emerald-500 mt-0.5">
                          +{formatUsd(profit)} profit
                        </div>
                      </div>
                    </div>

                    {/* Cost / Sell / Stock controls */}
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:text-xs">
                      <label className="space-y-0.5">
                        <span className="block font-semibold" style={{ color: "var(--ink-muted)" }}>
                          Cost
                        </span>
                        <input
                          key={`${p.id}-cost-${p.costPrice}`}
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
                          className="w-full h-9 px-1.5 sm:px-2 rounded-lg border font-bold text-xs"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        />
                      </label>

                      <label className="space-y-0.5">
                        <span className="block font-semibold" style={{ color: "var(--ink-muted)" }}>
                          Sell
                        </span>
                        <input
                          key={`${p.id}-sell-${p.sellPrice}`}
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
                          className="w-full h-9 px-1.5 sm:px-2 rounded-lg border font-bold text-xs"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        />
                      </label>

                      <label className="space-y-0.5">
                        <span
                          className={`block font-semibold ${p.stock < 3 ? "text-red-500 font-bold" : ""}`}
                          style={p.stock < 3 ? undefined : { color: "var(--ink-muted)" }}
                        >
                          Stock {p.stock < 3 ? "(Low)" : ""}
                        </span>
                        <input
                          key={`${p.id}-stock-${p.stock}`}
                          type="number"
                          min={0}
                          defaultValue={p.stock}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== p.stock) {
                              void handleQuickUpdate(p.id, { stock: val });
                            }
                          }}
                          className={`w-full h-9 px-1.5 sm:px-2 rounded-lg border font-bold text-xs ${
                            p.stock < 3 ? "text-red-500 border-red-500/50" : ""
                          }`}
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setEditingProduct({ ...p })}
                        className="pressable flex-1 h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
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
                        className="pressable w-9 h-9 rounded-xl border flex items-center justify-center text-red-500 cursor-pointer shrink-0"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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

              <div className="space-y-3">
                <div className="text-xs font-bold">
                  Categories (Click to toggle visibility, Edit to rename, or Add new)
                </div>
                <div className="flex flex-wrap gap-2">
                  {allCategories.map((cat) => {
                    const on = config.enabledCategories.includes(cat);
                    return (
                      <div
                        key={cat}
                        className="inline-flex items-center gap-1 rounded-full border p-1"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleCategoryEnabled(cat)}
                          className="pressable h-8 px-3 rounded-full text-xs font-bold cursor-pointer"
                          style={
                            on
                              ? {
                                  background: "var(--accent-bg)",
                                  color: "var(--accent-ink)",
                                }
                              : {
                                  color: "var(--ink-muted)",
                                }
                          }
                        >
                          {cat}
                        </button>
                        <button
                          type="button"
                          aria-label={`Rename ${cat}`}
                          onClick={() => setRenamingCat({ from: cat, to: cat })}
                          className="w-7 h-7 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        {allCategories.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Delete ${cat}`}
                            onClick={() => handleDeleteCategory(cat)}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-red-500 hover:opacity-80 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {renamingCat && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={renamingCat.to}
                      onChange={(e) =>
                        setRenamingCat({ ...renamingCat, to: e.target.value })
                      }
                      className="h-10 px-3 rounded-xl border text-xs font-medium flex-1"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleRenameCategory}
                      className="pressable accent-gradient-btn h-10 px-4 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Save Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingCat(null)}
                      className="h-10 px-3 rounded-xl border text-xs font-bold cursor-pointer"
                      style={{ borderColor: "var(--border)" }}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Add new category (e.g. Laptops, Monitors)..."
                    className="h-10 px-3 rounded-xl border text-xs font-medium flex-1"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="pressable h-10 px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <label className="block space-y-1 text-xs font-bold">
                <span>Support Hours</span>
                <input
                  type="text"
                  value={config.supportHours}
                  onChange={(e) =>
                    setConfig({ ...config, supportHours: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl border font-medium"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
              </label>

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
                  <span>USD → KHR Rate</span>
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

            <div className="surface-card rounded-3xl p-5 space-y-4">
              <h2 className="text-base font-black">Discount Promo Codes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newDiscount.code}
                  onChange={(e) =>
                    setNewDiscount({
                      ...newDiscount,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="Code (e.g. LIGA10)"
                  className="h-11 px-3 rounded-xl border text-xs font-bold uppercase"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
                <select
                  value={newDiscount.type}
                  onChange={(e) =>
                    setNewDiscount({
                      ...newDiscount,
                      type: e.target.value as "percent" | "fixed",
                    })
                  }
                  className="h-11 px-3 rounded-xl border text-xs font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  <option value="percent">Percent (%)</option>
                  <option value="fixed">Fixed ($ USD)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={newDiscount.value}
                  onChange={(e) =>
                    setNewDiscount({
                      ...newDiscount,
                      value: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="Value"
                  className="h-11 px-3 rounded-xl border text-xs font-bold"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddDiscount}
                  className="pressable accent-gradient-btn h-11 px-4 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Add Promo Code
                </button>
              </div>

              {discounts.length > 0 && (
                <div className="space-y-2">
                  {discounts.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-2xl p-3 border flex items-center justify-between gap-2 text-xs"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <div className="font-bold">
                        {d.code} ·{" "}
                        <span style={{ color: "var(--accent)" }}>
                          {d.type === "percent"
                            ? `${d.value}% OFF`
                            : `${formatUsd(d.value)} OFF`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleDiscount(d.id, !d.active)}
                          className="h-8 px-3 rounded-lg border font-bold cursor-pointer"
                          style={{ borderColor: "var(--border)" }}
                        >
                          {d.active ? "Active" : "Paused"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDiscount(d.id)}
                          aria-label={`Delete ${d.code}`}
                          className="w-8 h-8 rounded-lg border flex items-center justify-center text-red-500 cursor-pointer"
                          style={{ borderColor: "var(--border)" }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
                      {ord.customerName} · {ord.telegramOrPhone} ·{" "}
                      <strong>{ord.city}</strong>
                    </div>
                    <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                      {ord.address}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="px-2.5 py-1 rounded-full text-xs font-bold"
                      style={{
                        background: "var(--accent-soft)",
                        color: "var(--accent)",
                      }}
                    >
                      {ord.paymentMethod} · {ord.status}
                    </span>

                    {ord.paymentMethod === "KHQR" && (
                      <button
                        type="button"
                        disabled={ord.status === "Paid"}
                        onClick={() => handleOrderStatus(ord.id, "Paid")}
                        className="pressable h-8 px-3 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                          color: "#2563eb",
                        }}
                      >
                        Paid
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={ord.status === "Confirmed"}
                      onClick={() => handleOrderStatus(ord.id, "Confirmed")}
                      className="pressable h-8 px-3 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                        color: "#16a34a",
                      }}
                    >
                      Confirm
                    </button>

                    <button
                      type="button"
                      disabled={ord.status === "Cancelled"}
                      onClick={() => handleOrderStatus(ord.id, "Cancelled")}
                      className="pressable h-8 px-3 rounded-xl border text-xs font-bold text-red-500 cursor-pointer disabled:opacity-40"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                      }}
                    >
                      Reject
                    </button>

                    <button
                      type="button"
                      disabled={ord.status === "Delivered"}
                      onClick={() => handleOrderStatus(ord.id, "Delivered")}
                      className="pressable h-8 px-3 rounded-xl accent-gradient-btn text-xs font-bold cursor-pointer disabled:opacity-40"
                    >
                      Delivered
                    </button>
                  </div>
                </div>

                <div
                  className="rounded-2xl p-3 border text-xs space-y-2"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                >
                  {ord.items.map((item) => (
                    <div
                      key={`${ord.id}-${item.productId}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={item.image || "/products/pc-tower.svg"}
                          alt={item.title}
                          className="w-9 h-9 rounded-lg object-cover border shrink-0"
                          style={{
                            background: "var(--surface-elevated)",
                            borderColor: "var(--border)",
                          }}
                        />
                        <span className="truncate font-semibold">
                          {item.quantity}× {item.title}
                        </span>
                      </div>
                      <span className="font-bold shrink-0">
                        {formatUsd(item.sellPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                  {ord.discountUsd ? (
                    <div className="flex justify-between text-emerald-500 font-bold">
                      <span>Discount ({ord.discountCode || "Promo"})</span>
                      <span>−{formatUsd(ord.discountUsd)}</span>
                    </div>
                  ) : null}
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
                  {allCategories.map((c) => (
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

            <div className="grid grid-cols-2 gap-2.5">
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
                <span>
                  Discount (%) · Final:{" "}
                  {formatUsd(
                    effectivePrice({
                      sellPrice: Number(editingProduct.sellPrice) || 0,
                      discountPct: Number(editingProduct.discountPct) || 0,
                    }),
                  )}
                </span>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={editingProduct.discountPct ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      discountPct: Math.min(90, Math.max(0, Number(e.target.value) || 0)),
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

            <div className="flex items-center gap-3 p-2.5 rounded-2xl border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <img
                src={editingProduct.image || "/products/pc-tower.svg"}
                alt="Preview"
                className="w-14 h-14 rounded-xl object-cover border shrink-0"
                style={{ borderColor: "var(--border)" }}
              />
              <input
                type="text"
                value={editingProduct.image || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, image: e.target.value })
                }
                placeholder="Image URL or /products/..."
                className="flex-1 h-10 px-3 rounded-xl border text-xs font-medium"
                style={{
                  background: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                }}
              />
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
                placeholder="CPU · RAM · Storage · Warranty"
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

            {modalError && (
              <div
                role="alert"
                className="rounded-xl p-2.5 text-xs font-bold bg-red-500/10 text-red-500 border border-red-500/30"
              >
                {modalError}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="pressable accent-gradient-btn w-full h-12 rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {uploadingImage
                ? "Processing image..."
                : saving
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

