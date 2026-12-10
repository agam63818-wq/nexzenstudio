import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Download, ExternalLink, KeyRound, LockKeyhole } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getGuestCustomerFromSession } from '@/lib/store/guest';
import { GuestClaimForm } from '@/components/store/guest-claim-form';
import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
import { Container } from '@/components/ui/container';
import { PageHero } from '@/components/ui/page-hero';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My Library',
  description: 'Secure access to your NexZen Studio digital purchases.',
  robots: { index: false, follow: false },
};

type LibrarySnapshot = {
  accessMode: 'account' | 'guest' | null;
  products: Array<{ id: string; slug: string; title: string; short_description: string | null; status: string; delivery: Array<{ id: string; title: string; item_type: string }> }>;
  orders: Array<{ id: string; total_paise: number; currency: string; status: string; created_at: string }>;
  error?: string;
};

async function getLibrary(): Promise<LibrarySnapshot> {
  const auth = await createClient();
  const { data: userData } = await auth.auth.getUser();
  const admin = createAdminClient();
  let customerId: string | null = null;
  let accessMode: 'account' | 'guest' | null = null;

  if (userData.user) {
    const { data: linkedCustomer } = await admin.from('store_customers').select('id,user_id').eq('user_id', userData.user.id).maybeSingle();
    if (linkedCustomer) {
      customerId = linkedCustomer.id;
    } else if (userData.user.email && userData.user.email_confirmed_at) {
      const { data: guestCustomer } = await admin.from('store_customers').select('id,user_id').eq('email_normalized', userData.user.email.toLowerCase()).maybeSingle();
      if (guestCustomer && !guestCustomer.user_id) {
        const { data: linked } = await admin.from('store_customers').update({ user_id: userData.user.id, customer_type: 'account', email_verified_at: userData.user.email_confirmed_at }).eq('id', guestCustomer.id).is('user_id', null).select('id').maybeSingle();
        customerId = linked?.id ?? null;
        if (customerId) await admin.from('store_guest_claim_sessions').update({ revoked_at: new Date().toISOString() }).eq('customer_id', customerId).is('revoked_at', null);
      }
    }
    accessMode = customerId ? 'account' : null;
  } else {
    const guest = await getGuestCustomerFromSession();
    customerId = guest?.id ?? null;
    accessMode = customerId ? 'guest' : null;
  }

  if (!customerId) return { accessMode: null, products: [], orders: [] };

  const [{ data: access, error: accessError }, { data: entitlements, error: entitlementError }, { data: orders, error: ordersError }] = await Promise.all([
    admin.from('store_product_access').select('product_id').eq('customer_id', customerId).eq('status', 'active'),
    admin.from('store_entitlements').select('product_id').eq('customer_id', customerId).eq('status', 'active'),
    admin.from('store_orders').select('id,total_paise,currency,status,created_at').eq('customer_id', customerId).order('created_at', { ascending: false }).limit(50),
  ]);
  if (accessError) throw accessError;
  if (entitlementError) throw entitlementError;
  if (ordersError) throw ordersError;
  const activeAccessIds = new Set((access ?? []).map((item) => item.product_id));
  const ids = [...new Set((entitlements ?? []).map((item) => item.product_id).filter((id) => activeAccessIds.has(id)))];
  if (!ids.length) return { accessMode, products: [], orders: (orders ?? []) as LibrarySnapshot['orders'] };

  const [{ data: products }, { data: delivery }] = await Promise.all([
    admin.from('store_products').select('id,slug,title,short_description,status').in('id', ids),
    admin.from('store_product_delivery_items').select('id,product_id,title,item_type').in('product_id', ids).eq('access_mode', 'buyer_only').order('sort_order'),
  ]);

  return {
    accessMode,
    products: (products ?? []).map((product) => ({ ...product, delivery: (delivery ?? []).filter((item) => item.product_id === product.id) })),
    orders: (orders ?? []) as LibrarySnapshot['orders'],
  };
}

export default async function MyPurchasesPage() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const library = await getLibrary().catch((): LibrarySnapshot => ({ accessMode: null, products: [], orders: [], error: 'Your library is temporarily unavailable. Please try again shortly.' }));
  const hasLibrary = library.products.length > 0;
  const hasError = Boolean(library.error);
  const formatOrderAmount = (paise: number, currency: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(paise) / 100);

  return (
    <>
      <PageHero
        badge="Private library"
        title="Your purchased files."
        description="Every download re-checks your entitlement on the server and receives a short-lived private URL. Guest access is isolated to your verified claim session."
      />

      <Container size="narrow" className="pb-16 pt-8 sm:pt-10">
        {hasError ? (
          <EmptyState
            tone="danger"
            icon={<LockKeyhole size={19} />}
            title="We could not load your private library"
            body={library.error}
            action={<Link href="/my-purchases" className="inline-flex min-h-[44px] items-center rounded-full border border-line px-5 text-[13px] font-semibold text-fg">Try again</Link>}
          />
        ) : hasLibrary ? (
          <div className="grid gap-4">
            {library.products.map((product) => (
              <article key={product.id} className="rounded-card border border-line bg-surface/60 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-violet-300">Purchased product</p>
                    <h2 className="mt-2 font-display text-xl font-semibold leading-tight text-fg sm:text-2xl">{product.title}</h2>
                    {product.short_description && <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{product.short_description}</p>}
                  </div>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300" aria-hidden="true"><KeyRound size={15} /></span>
                </div>

                {product.delivery.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {product.delivery.map((item) => (
                      <li key={item.id}>
                        <a
                          href={`/api/store/download?item=${encodeURIComponent(item.id)}`}
                          className="flex min-h-[50px] items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.03] px-4 text-[13px] text-fg/90 transition hover:border-cyan-400/30 hover:bg-cyan-400/[0.06]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate">{item.title}</span>
                            <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">{item.item_type}</span>
                          </span>
                          {item.item_type === 'link' ? <ExternalLink size={15} className="shrink-0 text-cyan-300" aria-hidden="true" /> : <Download size={15} className="shrink-0 text-cyan-300" aria-hidden="true" />}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                {product.status === 'published' ? (
                  <Link href={`/p/${product.slug}`} className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-muted transition hover:text-fg">
                    View product <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted/60">Product archived · access preserved</span>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-card border border-line bg-surface/60 p-6 sm:p-10">
            <div className="max-w-xl">
              <p className="text-[14px] font-semibold text-fg">
                {library.accessMode === 'guest' ? 'No active access found for this claim.' : 'Claim your guest library.'}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                After a verified payment, your library appears here. If you checked out as a guest, request a secure email link using the address from your receipt.
              </p>
              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <Link href="/store" className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-brand px-5 text-[13px] font-semibold text-white">
                  Explore the store <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link href="/auth/login?next=/my-purchases" className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-line px-5 text-[13px] font-semibold text-fg">
                  Sign in
                </Link>
              </div>
              <GuestClaimForm />
            </div>
          </div>
        )}

        {library.orders.length > 0 && (
          <section className="mt-8 rounded-card border border-line bg-surface/40 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted/70">Purchase history</p>
              <Badge tone="neutral" mono>{library.orders.length}</Badge>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {library.orders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-mono text-[11px] text-muted">Order {order.id.slice(0, 8)}…</p>
                    <p className="mt-0.5 text-[10.5px] text-muted/60">{new Date(order.created_at).toLocaleString('en-IN')}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={order.status === 'captured' || order.status === 'paid' ? 'success' : 'neutral'} mono>{order.status.replace('_', ' ')}</Badge>
                    <span className="font-mono text-[13px] tabular text-fg">{formatOrderAmount(order.total_paise, order.currency)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}
