import type { ReactNode } from 'react';
import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';

export const dynamic = 'force-dynamic';

export default function StoreAdminLayout({ children }: { children: ReactNode }) {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  return children;
}
