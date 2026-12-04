'use client';

import { useEffect } from 'react';

export function StoreEventTracker({ eventType, productSlug, pageSlug }: { eventType: 'product_view' | 'sales_page_view'; productSlug?: string; pageSlug?: string }) {
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/store/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType, productSlug, pageSlug }),
      signal: controller.signal,
      keepalive: true,
    }).catch(() => undefined);
    return () => controller.abort();
  }, [eventType, pageSlug, productSlug]);
  return null;
}
