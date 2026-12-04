'use client';

import { StoreErrorState } from '@/components/store/store-status-state';

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StoreErrorState reset={reset} />;
}
