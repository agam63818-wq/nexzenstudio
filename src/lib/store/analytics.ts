import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import type { SupabaseClient } from '@supabase/supabase-js';

export type StoreAnalyticsEventType = 'product_view' | 'sales_page_view' | 'checkout_start' | 'purchase_success' | 'delivery_download';

export async function recordStoreAnalyticsEvent(input: {
  eventType: StoreAnalyticsEventType;
  visitorHash: string;
  productId?: string | null;
  pageId?: string | null;
  orderId?: string | null;
  admin?: SupabaseClient;
}) {
  if (!/^[a-f0-9]{64}$/.test(input.visitorHash)) return;
  const admin = input.admin ?? createAdminClient();
  const { error } = await admin.from('store_analytics_events').insert({
    event_type: input.eventType,
    visitor_hash: input.visitorHash,
    product_id: input.productId ?? null,
    page_id: input.pageId ?? null,
    order_id: input.orderId ?? null,
  });
  if (error) throw error;
}
