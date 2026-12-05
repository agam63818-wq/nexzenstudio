import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Download, KeyRound, LockKeyhole } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { getGuestCustomerFromSession } from '@/lib/store/guest';
import { requireAuthorizedTestBuyer } from '@/lib/store/test-access';
import { StoreHeader } from '@/components/store/store-header';
import { GuestClaimForm } from '@/components/store/guest-claim-form';
import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My Library',
  description: 'Secure access to your NexZen Studio digital purchases.',
  robots: { index: false, follow: false },
};

type LibrarySnapshot = {
  accessMode: 'account' | 'guest' | 'test' | null;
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

async function getTestLibrary() {
  const buyer = await requireAuthorizedTestBuyer();
  const admin = createTestAdminClient();
  const customerId = buyer.testCustomerId;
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
  if (!ids.length) return { accessMode: 'test' as const, products: [], orders: (orders ?? []) as LibrarySnapshot['orders'] };

  const [{ data: products, error: productError }, { data: delivery, error: deliveryError }] = await Promise.all([
    admin.from('store_products').select('id,slug,title,short_description,status').in('id', ids),
    admin.from('store_product_delivery_items').select('id,product_id,title,item_type').in('product_id', ids).eq('access_mode', 'buyer_only').order('sort_order'),
  ]);
  if (productError) throw productError;
  if (deliveryError) throw deliveryError;
  return {
    accessMode: 'test' as const,
    products: (products ?? []).map((product) => ({ ...product, delivery: (delivery ?? []).filter((item) => item.product_id === product.id) })),
    orders: (orders ?? []) as LibrarySnapshot['orders'],
  };
}

export default async function MyPurchasesPage() {
  let testDownloadMode = false;
  let library: LibrarySnapshot;
  if (!isStoreEnabled()) {
    try {
      library = await getTestLibrary();
      testDownloadMode = true;
    } catch {
      return <StoreDisabledState />;
    }
  } else {
    library = await getLibrary().catch((): LibrarySnapshot => ({ accessMode: null, products: [], orders: [], error: 'Your library is temporarily unavailable. Please try again shortly.' }));
  }
  const hasLibrary = library.products.length > 0;
  const hasError = Boolean(library.error);
  const formatOrderAmount = (paise: number, currency: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(paise) / 100);

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(0,229,255,0.1),transparent_70%)]" />
      <div className="relative mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
        <StoreHeader compact />
        <div className="mx-auto mt-10 max-w-4xl">
          <div className="flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-2xl border border-neon-cyan/25 bg-neon-cyan/10 text-neon-cyan"><LockKeyhole size={24} /></div><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">Private library</p><h1 className="mt-1 font-display text-3xl font-black tracking-tight text-white sm:text-4xl">Your purchased tools.</h1></div></div>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-400">Every download checks your current entitlement on the server and receives a short-lived private URL. Guest access is isolated to your verified claim session.</p>

          {hasError ? <div className="mt-8 rounded-[2rem] border border-red-400/20 bg-red-400/5 p-8 text-sm leading-relaxed text-red-100"><p className="font-semibold">We could not load your private library.</p><p className="mt-2 text-red-200/70">{library.error}</p><Link href="/my-purchases" className="mt-5 inline-flex tap-target items-center justify-center rounded-full border border-red-300/25 px-4 text-xs font-semibold text-red-100">Try again</Link></div> : hasLibrary ? <div className="mt-8 grid gap-5 md:grid-cols-2">{library.products.map((product) => <article key={product.id} className="rounded-[1.75rem] border border-white/10 bg-space-900/75 p-6 shadow-glass-lg"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-purple">Purchased product</p><h2 className="mt-2 font-display text-2xl font-bold text-white">{product.title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-500">{product.short_description}</p></div><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><KeyRound size={16} /></span></div><div className="mt-6 space-y-2">{product.delivery.map((item) => <a key={item.id} href={`${testDownloadMode ? '/api/store/test/download' : '/api/store/download'}?item=${encodeURIComponent(item.id)}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-200 transition hover:border-neon-cyan/30 hover:bg-neon-cyan/5"><span>{item.title}<span className="ml-2 text-[10px] uppercase tracking-wider text-slate-600">{item.item_type}</span></span><Download size={16} className="text-neon-cyan" /></a>)}</div>{product.status === 'published' ? <Link href={`/p/${product.slug}`} className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-white">View product <ArrowRight size={13} /></Link> : <span className="mt-5 inline-flex items-center gap-2 text-xs text-slate-600">Product archived · access preserved</span>}</article>)}</div> : <div className="mt-8 rounded-[2rem] border border-white/10 bg-space-900/70 p-8 shadow-glass-lg sm:p-12"><div className="max-w-xl"><p className="text-sm font-semibold text-white">{library.accessMode === 'guest' ? 'No active access found for this claim.' : 'Claim your guest library.'}</p><p className="mt-2 text-sm leading-relaxed text-slate-500">After a verified payment, your library appears here. If you checked out as a guest, request a secure email link using the address from your receipt.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/store" className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Explore the store <ArrowRight size={15} /></Link><Link href="/auth/login?next=/my-purchases" className="tap-target inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-slate-200">Sign in</Link></div><GuestClaimForm /></div></div>}

          {library.orders.length > 0 && <section className="mt-10 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Purchase history</p><div className="mt-4 divide-y divide-white/5">{library.orders.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div><p className="font-mono text-xs text-slate-400">Order {order.id.slice(0, 8)}…</p><p className="mt-1 text-[11px] text-slate-600">{new Date(order.created_at).toLocaleString('en-IN')}</p></div><div className="flex items-center gap-3"><span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] capitalize text-slate-500">{order.status.replace('_', ' ')}</span><span className="font-display font-bold text-white">{formatOrderAmount(order.total_paise, order.currency)}</span></div></div>)}</div></section>}
        </div>
      </div>
    </section>
  );
}
