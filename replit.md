# NexZen Studio

Digital-products store for practical PDF guides, setup guides and downloadable learning resources. See `README.md`.

## Tech Stack

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 3
- **Animation:** Framer Motion (UI) + React Three Fiber / drei (subtle desktop-only hero background)
- **Backend/DB:** Supabase (Auth, PostgreSQL, Storage)
- **Payments:** Razorpay (server-side price validation, signature verification)
- **Deploy:** Vercel

## Running locally

```bash
npm run dev
```

Environment values are listed in `.env.example`. Never commit secrets.

## Project Structure

```
src/
  app/          — App Router pages (home, store, p/[slug], about, contact, policy pages, my-purchases, admin, api)
  components/   — layout, home, store, public, ui, three, admin
  lib/          — Supabase clients, store (commerce, public-catalog), nav, utilities
supabase/
  migrations/   — SQL migration files (forward-only; do not edit applied migrations)
```

## Notes

- Retired sections (/prompts, /apks, /games, /tools, /resources, /blog, /gallery) return 410 from `src/proxy.ts`.
- The admin area still contains legacy content managers; they are not linked from the public site and require admin login.
- The 3D layer uses `AdaptiveThree` and is mounted only on desktop with a fine pointer and no reduced-motion preference.
