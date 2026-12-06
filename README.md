# NexZen Studio

A digital-products store for practical PDF guides, setup guides and downloadable learning resources.
Production site: https://nexzenstudio.vercel.app

## What the public site contains

| Route | Purpose |
| --- | --- |
| `/` | Homepage: hero, featured product, trust chips, featured products, delivery steps, support info, FAQ |
| `/store` | Digital Store catalog with search and category filter |
| `/p/[slug]` | Product page (what is included, file format, requirements, delivery, refund link, support) |
| `/about`, `/contact` | Studio and support information |
| `/terms`, `/privacy`, `/refund-policy`, `/delivery-policy` | Legal and policy pages (linked from the footer) |
| `/my-purchases` | Buyer library (private, `noindex`) |

Public navigation is only **Home, Store, About, Contact**. Legal links live in the footer.

### Retired sections

`/prompts`, `/apks`, `/games`, `/tools`, `/resources`, `/blog`, `/gallery` (and any child route), plus `/images`, `/videos` and `/rss.xml`,
return **HTTP 410 Gone** with `X-Robots-Tag: noindex, nofollow`. This is handled in `src/proxy.ts` using
`src/lib/nav.ts` (`RETIRED_PATH_PREFIXES`). The page code was removed from the repository (it is in git history);
**no database rows were deleted or changed**.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 3
- Framer Motion, React Three Fiber (subtle ambient hero background, desktop only)
- Supabase (Auth, PostgreSQL, Storage), Razorpay (payments)
- Deployed on Vercel

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in Supabase and Store settings
npm run dev
```

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
node --test tests/*.mjs
```

## Storefront rules

- Only **published** products with a **valid delivery configuration** are shown as purchasable
  (`src/lib/store/public-catalog.ts`, read-only).
- The homepage never uses mock data and never shows invented ratings, testimonials, customer counts or fake scarcity.
- Payment, entitlement and download code (`src/lib/store/commerce.ts`, `razorpay.ts`, `src/app/api/store/*`, webhooks) is
  security-sensitive. Do not change it as part of design work.
- Policy pages contain `TODO(owner)` markers for facts only the business owner can supply (legal name, address, final refund terms).

## Hero portrait

`public/images/agam-nexzen-studio.webp` (1107x1038) and `agam-nexzen-studio-mobile.webp` (640x600). The images have an opaque dark
backdrop; the hero blends them with a CSS mask. Replace with true transparent cut-outs if a cleaner edge is wanted.
