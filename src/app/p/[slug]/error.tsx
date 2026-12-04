'use client';

import { StoreErrorState } from '@/components/store/store-status-state';

export default function ProductError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StoreErrorState title="Product page unavailable" description="We could not load this product right now. No checkout or access state was changed." reset={reset} />;
}
