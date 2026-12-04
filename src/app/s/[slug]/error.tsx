'use client';

import { StoreErrorState } from '@/components/store/store-status-state';

export default function SalesPageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StoreErrorState title="Sales page unavailable" description="This collection could not be loaded right now. Try again or return to the digital store." reset={reset} />;
}
