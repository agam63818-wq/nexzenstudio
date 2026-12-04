'use client';

import { StoreErrorState } from '@/components/store/store-status-state';

export default function LibraryError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StoreErrorState title="Your library needs another try" description="We could not load your purchase access right now. No entitlement or download state was changed." reset={reset} />;
}
