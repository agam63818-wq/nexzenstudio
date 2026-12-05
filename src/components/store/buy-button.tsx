import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';
import { PurchasesComingSoonState } from './store-status-state';

export function BuyButton({ product, label = 'Buy securely', salesPageSlug, purchaseEnabled = true }: { product: MockProduct; label?: string; salesPageSlug?: string; purchaseEnabled?: boolean }) {
  const checkoutContext = salesPageSlug ? `&sales_page=${encodeURIComponent(salesPageSlug)}` : '';
  if (!purchaseEnabled) return <PurchasesComingSoonState compact />;
  return (
    <Link
      href={`/checkout?product=${encodeURIComponent(product.slug)}${checkoutContext}`}
      className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 font-bold text-white shadow-neon-md transition hover:shadow-neon-lg"
    >
      {label} · {formatINR(product.pricePaise)}
      <ArrowRight size={16} />
    </Link>
  );
}
