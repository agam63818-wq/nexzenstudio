'use client';

import { StoreErrorState } from '@/components/store/store-status-state';

export default function CheckoutError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StoreErrorState title="Checkout is temporarily unavailable" description="No payment was started. Try again, or return to the product page and restart the handoff." reset={reset} />;
}
