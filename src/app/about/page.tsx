import { ArrowRight, Boxes, Code2, FileText, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { PublicPageShell, InfoCard, InfoSection, PolicyLinkRow } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';

export const metadata = publicPageMetadata({
  title: 'About NexZen Studio',
  description: 'Learn what NexZen Studio publishes: practical digital products, creator resources, prompts, apps, games and tools.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <PublicPageShell
      badge="About the studio"
      title="About NexZen Studio"
      gradientTitle="NexZen Studio"
      description="A creator-focused digital studio and resource hub for practical ideas, tools and digital goods."
    >
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <InfoSection eyebrow="The studio" title="Useful digital work, clearly explained.">
          <p>NexZen Studio is the public brand used by this website. It brings together technology-focused resources for people who want to explore ideas, create with modern tools and finish more useful work.</p>
          <p>The current site includes AI prompt libraries, image and video prompt resources, APKs, games, tools, downloadable resources, articles and a Digital Store for selected products where catalog and commerce access are enabled.</p>
          <p>Store products are digital goods. Depending on the product record, a customer may receive a PDF or another digital file, structured content, a protected link or a buyer-only library item. Each product page is responsible for describing what is actually included.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <InfoCard title="Create" tone="violet"><Sparkles size={16} className="mb-3 text-neon-purple" aria-hidden="true" />Prompt systems and resources for creative workflows.</InfoCard>
            <InfoCard title="Build" tone="cyan"><Code2 size={16} className="mb-3 text-neon-cyan" aria-hidden="true" />Technology-focused tools, apps and practical guides.</InfoCard>
            <InfoCard title="Learn" tone="gold"><FileText size={16} className="mb-3 text-neon-gold" aria-hidden="true" />Digital products with clear scope, format and limitations.</InfoCard>
          </div>
        </InfoSection>

        <div className="space-y-6">
          <InfoSection eyebrow="Our approach" title="Customer clarity over hype.">
            <p>Product descriptions should tell you what a resource covers, what format it uses and what it cannot guarantee. Technical conditions, platform quotas and third-party availability can change, so current official documentation and live service output remain the final authority.</p>
            <p>The Store is designed around server-validated product data, transparent pricing and protected delivery. When commerce is disabled, the public catalog can remain available for browsing without pretending that a purchase or download is possible.</p>
          </InfoSection>
          <InfoCard title="No invented credentials" tone="gold">
            <p>This page does not claim a legal entity, founding date, team size, awards, registration or physical office because those details have not been provided as verified business information.</p>
          </InfoCard>
        </div>
      </div>

      <section className="mt-6 rounded-[1.75rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">Keep exploring</p><h2 className="mt-2 font-display text-2xl font-bold text-white">Find the right next step.</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">Browse the public catalogue, read the delivery terms or contact the studio about a customer question.</p></div>
          <Link href="/store" className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Open Digital Store <ArrowRight size={15} /></Link>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <PolicyLinkRow href="/contact" label="Contact Us" description="Order, delivery, billing and refund questions" />
          <PolicyLinkRow href="/delivery-policy" label="Digital Delivery" description="Formats, access and troubleshooting" />
          <PolicyLinkRow href="/privacy" label="Privacy Policy" description="What the current implementation stores" />
        </div>
      </section>
    </PublicPageShell>
  );
}
