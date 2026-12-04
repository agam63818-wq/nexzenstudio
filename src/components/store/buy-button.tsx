import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';

export function BuyButton({ product, label = 'Buy securely', salesPageSlug }: { product: MockProduct; label?: string; salesPageSlug?: string }) {
  const checkoutContext = salesPageSlug ? `&sales_page=${encodeURIComponent(salesPageSlug)}` : '';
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
