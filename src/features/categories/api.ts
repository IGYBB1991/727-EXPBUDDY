import { useQuery } from "@tanstack/react-query";

import type { Tables } from "@/lib/database.types";
import { db } from "@/lib/supabase";

export type Category = Tables<"categories">;
export type PaymentMethod = Tables<"payment_methods">;

export const categoryKeys = { all: ["categories"] as const };
export const paymentMethodKeys = { all: ["payment-methods"] as const };

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await db()
        .from("categories")
        .select("*")
        .order("archived")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function usePaymentMethods() {
  return useQuery({
    queryKey: paymentMethodKeys.all,
    queryFn: async (): Promise<PaymentMethod[]> => {
      const { data, error } = await db()
        .from("payment_methods")
        .select("*")
        .order("archived")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}
