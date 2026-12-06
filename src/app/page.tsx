import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, FileText, HelpCircle, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { ProductCard } from '@/components/store/product-card';
import { ProductGrid } from '@/components/store/product-grid';
import { getPublishedStoreProducts, getPublicAssetUrl, getStoreDataDiagnostic, storeProductToMockProduct } from '@/lib/store/commerce';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { publicPageMetadata } from '@/lib/public-metadata';
import { formatINR } from '@/lib/store/mock-data';
import type { MockProduct } from '@/lib/store/mock-data';

export const metadata: Metadata = publicPageMetadata({
  title: 'Digital Products for Clearer Work',
  description: 'Explore the published NexZen Studio catalog of clearly described digital products with INR pricing and delivery details.',
  path: '/',
});

export const dynamic = 'force-dynamic';

async function getCatalog(): Promise<{ products: MockProduct[]; error: string | null }> {
  if (!isPublicStoreEnabled()) return { products: [], error: null };
  try {
    const rows = await getPublishedStoreProducts();
    return {
      products: rows.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path))),
      error: null,
    };
  } catch (error) {
    return { products: [], error: getStoreDataDiagnostic(error) };
  }
}

function FaqItem({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-white/10 bg-white/[0.025] px-5 py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
        {question}
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/10 text-slate-500 transition group-open:rotate-45 group-open:text-neon-cyan">+</span>
      </summary>
      <p className="max-w-2xl pt-3 text-sm leading-relaxed text-slate-400">{children}</p>
    </details>
  );
}

export default async function HomePage() {
  const { products, error } = await getCatalog();
  const featuredProduct = products.find((product) => product.featured) ?? products[0] ?? null;
  const remainingProducts = featuredProduct ? products.filter((product) => product.id !== featuredProduct.id) : [];
  const categories = Array.from(new Set(products.map((product) => product.category))).sort();
  const catalogOnly = !isStoreEnabled();

  return (
    <div className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[48rem] bg-[radial-gradient(ellipse_68%_52%_at_72%_0%,rgba(155,109,255,0.18),transparent_68%),radial-gradient(ellipse_48%_38%_at_5%_8%,rgba(0,229,255,0.08),transparent_72%)]" />

      <section className="relative mx-auto max-w-7xl px-4 pb-20 pt-14 md:px-8 md:pb-28 md:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-neon-purple/25 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-neon-purple">
              <Sparkles size={12} aria-hidden="true" /> NexZen Digital Store
            </div>
            <h1 className="mt-6 max-w-4xl font-display text-5xl font-black leading-[0.96] tracking-[-0.055em] text-white sm:text-6xl lg:text-7xl">
              Useful digital products.
              <span className="mt-2 block text-gradient">No extra noise.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Browse a focused catalog where the product page tells you what is included, what format it uses, what it costs in INR and how delivery is currently configured.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/store" className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white shadow-neon-md transition hover:shadow-neon-lg">
                Browse the store <ArrowRight size={16} />
              </Link>
              <Link href="/about" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-5 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/[0.07]">
                About the studio
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-2"><Check size={14} className="text-neon-cyan" /> Published catalog data</span>
              <span className="inline-flex items-center gap-2"><Check size={14} className="text-neon-cyan" /> Transparent INR pricing</span>
              <span className="inline-flex items-center gap-2"><Check size={14} className="text-neon-cyan" /> Delivery status shown</span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-8 rounded-full bg-neon-purple/15 blur-[80px]" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-space-900/75 p-5 shadow-glass-lg backdrop-blur-xl sm:p-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                <span>Store / signal</span>
                <span className="text-neon-cyan">NZX-01</span>
              </div>
              <div className="py-8 sm:py-10">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">Start with clarity</p>
                <p className="mt-4 max-w-sm font-display text-3xl font-bold leading-tight text-white sm:text-4xl">Read the scope before you choose the file.</p>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-500">Product pages keep description, contents, format, pricing and the current access state together.</p>
              </div>
              <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                {[
                  ['01', 'Scope', 'What the record says'],
                  ['02', 'Format', 'What the file is'],
                  ['03', 'Access', 'What is enabled'],
                ].map(([number, title, text]) => <div key={number} className="rounded-xl border border-white/10 bg-white/[0.025] p-3"><span className="font-mono text-[10px] text-neon-purple">{number}</span><p className="mt-2 text-xs font-semibold text-white">{title}</p><p className="mt-1 text-[10px] leading-relaxed text-slate-600">{text}</p></div>)}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="featured" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 py-16 md:px-8 md:py-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">Published products</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">The store, from the source.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-500">Only published catalog records appear here. No placeholder products, invented ratings or unsupported claims are used in this storefront.</p>
          </div>
          <Link href="/store" className="inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan transition hover:text-white">View all products <ArrowRight size={15} /></Link>
        </div>

        {error ? <div className="mt-8 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-amber-100/80">{error}</div> : products.length === 0 ? <div className="mt-8 rounded-[1.75rem] border border-dashed border-white/15 bg-white/[0.02] p-8 text-center sm:p-12"><FileText size={22} className="mx-auto text-slate-600" /><h3 className="mt-4 font-display text-xl font-bold text-white">The published catalog is empty here.</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500">Products will appear after an authorized Admin publishes them. Existing records are not changed by this page.</p></div> : (
          <div className="mt-8">
            {featuredProduct && <ProductCard product={featuredProduct} featured />}
            {remainingProducts.length > 0 && <div className="mt-5"><ProductGrid products={remainingProducts} /></div>}
          </div>
        )}
      </section>

      <section className="relative mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple">Browse by category</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Find the layer that matches the work.</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-500">Categories below come directly from the published product records. The catalog can stay small without pretending to be bigger.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.length > 0 ? categories.map((category) => <Link key={category} href={`/store?category=${encodeURIComponent(category)}#catalog-results`} className="group flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:-translate-y-0.5 hover:border-neon-purple/35 hover:bg-neon-purple/5"><span><span className="block text-sm font-semibold text-white">{category}</span><span className="mt-1 block text-xs text-slate-600">Published catalog category</span></span><ArrowRight size={16} className="text-slate-600 transition group-hover:translate-x-1 group-hover:text-neon-cyan" /></Link>) : <div className="rounded-2xl border border-dashed border-white/15 p-6 text-sm text-slate-500 sm:col-span-2">Categories will appear when published product records are available.</div>}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">Why this storefront</p><h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">Clarity is part of the product.</h2><p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-500">A useful buying experience should make it easy to understand the decision before any checkout step.</p></div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: FileText, title: 'Product-first pages', body: 'Description, included contents, format and requirements are kept together instead of scattered across unrelated pages.' },
            { icon: ShieldCheck, title: 'Status before promises', body: 'Catalog visibility is separate from checkout, payment verification and buyer-only delivery.' },
            { icon: LockKeyhole, title: 'No exposed delivery links', body: 'When protected delivery is configured, access is checked server-side before a short-lived link is created.' },
          ].map(({ icon: Icon, title, body }) => <div key={title} className="rounded-[1.5rem] border border-white/10 bg-white/[0.025] p-6"><span className="grid h-11 w-11 place-items-center rounded-2xl border border-neon-purple/25 bg-neon-purple/10 text-neon-purple"><Icon size={19} /></span><h3 className="mt-5 font-display text-xl font-bold text-white">{title}</h3><p className="mt-3 text-sm leading-relaxed text-slate-500">{body}</p></div>)}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[2rem] border border-neon-purple/20 bg-neon-purple/5 p-6 sm:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple">Digital delivery</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Know what happens after a verified purchase.</h2>
            <div className="mt-7 space-y-4">
              {[
                'The product page identifies the recorded format and delivery label.',
                'A buyer-only file is not treated as a public Storage URL.',
                'The server must verify payment and entitlement before protected access.',
                'The current Razorpay Test flow is payment verification only and creates no order, entitlement or download.',
              ].map((item) => <div key={item} className="flex gap-3 text-sm leading-relaxed text-slate-400"><span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-neon-purple/15 text-neon-purple"><Check size={12} /></span>{item}</div>)}
            </div>
            <Link href="/delivery-policy" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan transition hover:text-white">Read delivery policy <ArrowRight size={15} /></Link>
          </div>
          <div className="rounded-[2rem] border border-white/10 bg-space-900/65 p-6 shadow-glass-lg sm:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">Current access state</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Browse without an account.</h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">No login is required to read the catalog. The approved Test checkout is a guest payment-verification path for the configured product and does not create customer commerce records or delivery access.</p>
            <div className="mt-7 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-relaxed text-amber-100/75">{catalogOnly ? 'The full Store purchase gate is currently disabled. Product pages show the recorded status instead of presenting an unavailable purchase as active.' : 'The full Store purchase gate is controlled separately from catalog visibility. Follow the product page for its current CTA and delivery state.'}</div>
            <Link href="/contact" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan transition hover:text-white"><Mail size={15} /> Need support context? <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-4xl px-4 py-16 md:px-8 md:py-24">
        <div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-gold">Before you choose</p><h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">Questions, answered plainly.</h2></div>
        <div className="mt-8 space-y-3">
          <FaqItem question="What will I receive?"><span>Each published product page names its format, included contents and delivery label. If buyer-only delivery is not configured, the page says so rather than promising a download.</span></FaqItem>
          <FaqItem question="Are the prices real and in INR?"><span>The store reads published catalog pricing from the server and formats the recorded currency as INR. The product page is the authoritative place to review the current amount.</span></FaqItem>
          <FaqItem question="Do I need to create an account to browse or use Test checkout?"><span>No account is required to browse. The approved Test path is guest-accessible and is limited to payment/signature verification; it does not grant product access or create customer commerce records.</span></FaqItem>
          <FaqItem question="Where should I ask a support question?"><span>Use the Contact page. It shows a support address only when one is explicitly configured in Store settings and otherwise shows the owner information still required.</span></FaqItem>
        </div>
      </section>

      <section className="relative mx-auto max-w-5xl px-4 pb-20 pt-4 text-center md:px-8 md:pb-28">
        <div className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.015] p-8 sm:p-12"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple">Take a closer look</p><h2 className="mx-auto mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">Start with the product page.</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-500">Read the actual catalog record before you decide whether it fits the work in front of you.</p><Link href="/store" className="tap-target mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-space-950 transition hover:bg-neon-cyan">Open the store <ArrowRight size={16} /></Link></div>
      </section>
    </div>
  );
}
