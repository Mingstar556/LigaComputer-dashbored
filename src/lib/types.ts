export const DEFAULT_CATEGORIES = [
  "Accessories",
  "Software licenses",
  "Network Sector",
  "Printer",
  "PC",
  "Computer part",
] as const;

export const CATEGORIES = DEFAULT_CATEGORIES;

export type Category = string;

export type PaymentMethod = "COD" | "KHQR";

export type OrderStatus =
  | "Pending"
  | "Paid"
  | "Confirmed"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

export interface Product {
  id: string;
  sku: string;
  title: string;
  category: Category;
  costPrice: number;
  sellPrice: number;
  discountPct?: number;
  stock: number;
  image: string;
  badge?: string;
  featured: boolean;
  active: boolean;
  specs: string;
  description: string;
  aspectRatio?: "tall" | "square" | "portrait";
  createdAt: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  active: boolean;
}

export interface StoreConfig {
  storeName: string;
  tagline: string;
  announcement: string;
  announcementEnabled: boolean;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  supportPhone: string;
  supportTelegram: string;
  supportHours: string;
  khqrMerchantName: string;
  khqrAccountId: string;
  khqrExchangeRate: number;
  defaultTheme: "light" | "dark";
  categories?: Category[];
  enabledCategories: Category[];
  analyticsResetAt?: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  sku: string;
  quantity: number;
  costPrice: number;
  sellPrice: number;
  image: string;
}

export interface User {
  id: string;
  name: string;
  contact: string;
  passwordHash: string;
  city?: string;
  address?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderCode: string;
  userId?: string;
  customerName: string;
  telegramOrPhone: string;
  city: string;
  address: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  items: OrderItem[];
  discountCode?: string;
  discountUsd?: number;
  stockDeducted?: boolean;
  totalUsd: number;
  totalKhr: number;
  totalCost: number;
  createdAt: string;
}

export interface LocalDatabase {
  products: Product[];
  storeConfig: StoreConfig;
  orders: Order[];
  discounts?: DiscountCode[];
  users?: User[];
}

export interface CartItem {
  productId: string;
  quantity: number;
  selected: boolean;
}
