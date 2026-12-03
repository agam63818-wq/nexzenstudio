'use client';

import { StoreErrorState } from '@/components/store/store-status-state';

export default function StoreAdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StoreErrorState title="Store admin needs another try" description="The admin workspace could not load this module. No catalog, order or access state was changed." reset={reset} />;
}
