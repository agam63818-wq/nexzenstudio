import type { MockProduct } from '@/lib/store/mock-data';
import { ProductCard } from './product-card';

export function ProductGrid({ products, featured = false }: { products: MockProduct[]; featured?: boolean }) {
  return (
    <div className={featured ? 'grid gap-5 lg:grid-cols-2' : 'grid gap-5 md:grid-cols-2 xl:grid-cols-3'}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} featured={featured} />
      ))}
    </div>
  );
}
