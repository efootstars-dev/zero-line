export type UserRole = "user" | "admin";

export type OrderStatus =
  | "pending"
  | "paid"
  | "completed"
  | "failed"
  | "refunded";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  price_cents: number;
  currency: string;
  storage_path: string;
  page_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  user_id: string | null;
  customer_email: string;
  product_id: string;
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  stripe_customer_id: string | null;
  amount_cents: number;
  currency: string;
  status: OrderStatus;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DownloadLog {
  id: string;
  user_id: string;
  order_id: string;
  product_id: string;
  signed_url_expires_at: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}
