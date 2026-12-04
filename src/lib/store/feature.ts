import 'server-only';

import { NextResponse } from 'next/server';

export const STORE_DISABLED_MESSAGE = 'The Digital Store is not enabled in this environment.';

/** Store is deliberately fail-closed unless the deployment opts in explicitly. */
export function isStoreEnabled() {
  return process.env.STORE_ENABLED === 'true';
}

export function assertStoreEnabled() {
  if (!isStoreEnabled()) throw new Error(STORE_DISABLED_MESSAGE);
}

export function storeDisabledResponse() {
  return NextResponse.json(
    { error: STORE_DISABLED_MESSAGE },
    {
      status: 503,
      headers: {
        'Cache-Control': 'no-store',
        'Retry-After': '3600',
      },
    },
  );
}
