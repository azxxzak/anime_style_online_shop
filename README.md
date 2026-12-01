# Anime Shop

An online shop for anime merchandise in Mongolia. Staff copy products from Taobao into the shop in a few clicks, and customers order in Mongolian and pay in tögrög (₮).

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![Payload CMS 3](https://img.shields.io/badge/Payload_CMS-3-000000?logo=payloadcms)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)

## What it does

- **Storefront.** Customers browse by category, anime title and audience (men, women, unisex), search, and scroll through an endless product grid. Each product can have up to 3 option groups (size, colour, phone model) with their own price.
- **Taobao import.** Staff open a product on Taobao, click a bookmark, paste the result into the admin, and get a draft product with images, options, a size table and a price already worked out in ₮.
- **Checkout with a map.** Customers drop a pin on a map of Ulaanbaatar. The server picks the delivery zone and fee from that point.
- **Bank-transfer payment.** Each order gets a code that the customer uses as the transfer reference. Staff mark the order paid in the admin. Unpaid orders expire after a set number of hours (24 by default).
- **Accounts are optional.** Customers can order as guests or sign up with a phone number and password. Signing up later attaches the guest orders made in that browser.

## Screenshots

These come from a local run with the demo data from `src/seed.ts`.

| Home | Product |
| --- | --- |
| ![Home page with category chips, search and filters](docs/images/home.png) | ![Product page with price, quantity and delivery info](docs/images/product.png) |

| Checkout | Admin: Taobao import |
| --- | --- |
| ![Checkout form with the delivery-zone map](docs/images/checkout.png) | ![Admin view for importing a Taobao product](docs/images/admin-import.png) |

<img src="docs/images/home-mobile.png" alt="Home page on a phone" width="300">

## Adding a product from Taobao

This is the main time-saver for staff. Instead of typing a product in by hand, they copy it from Taobao.

1. **Install the bookmarklet once.** In the admin, open **Taobao импорт** (`/admin/taobao-import`) and drag the **Taobao → Anime Shop** button to the browser's bookmarks bar. A bookmarklet is a bookmark that runs a small script on the page you are viewing.
2. **Copy from Taobao.** Open the product on Taobao or Tmall in your own logged-in browser and click the bookmark. It reads the title, price in yuan (¥), up to 10 photos, up to 30 detail images, the option lists (with their photos), the seller and the size table. It copies all of that to the clipboard as JSON. It sends nothing anywhere.
3. **Paste into the admin.** Paste the JSON into the import form. The form fills itself in, translates Chinese option values (such as 黑色 → хар) with a built-in dictionary, and shows the suggested ₮ price. Fix anything the bookmarklet missed, give the product a Mongolian name, and pick a category.
4. **Import.** The server checks the data, downloads the images into the shop's own storage, and creates a **draft** product. Importing the same Taobao item again returns an error, or refreshes only the parts you choose (price, images, options, size table) in update mode.
5. **Publish.** Staff review the draft and set it to published.

The suggested price comes from settings that staff can change in the admin:

```
price ₮ = round up to roundToMnt( (price ¥ × cnyToMnt + cargo ₮) × (1 + marginPercent / 100) )
```

Each option's extra cost is that option's own suggested price minus the base price. The formula is in `shop/src/lib/pricing.ts`.

## How it works

```mermaid
flowchart LR
    subgraph Staff
      T[Taobao page] -->|bookmarklet copies JSON| A[Admin import form]
      A -->|POST /api/products/import| D[(Draft product)]
      D -->|publish| P[(Published product)]
    end
    subgraph Customer
      P --> H[Browse and search]
      H --> C[Cart in the browser]
      C -->|placeOrder server action| O[(Order: pending payment)]
      O -->|bank transfer, staff confirm| Paid[(Paid → ordered → shipping → delivered)]
    end
```

1. Payload CMS stores products, categories, orders, customers and shop settings, and serves the admin at `/admin`.
2. The storefront is a set of Next.js server components under `shop/src/app/(frontend)`. They query Payload directly through its Local API (a function call, not an HTTP request).
3. The cart lives in the browser's localStorage and keeps only product IDs, options and quantities.
4. At checkout a server action re-reads every price from the database, works out the delivery zone from the map pin, and saves the order with a copy of each line item.
5. The order page `/orders/<code>?t=<token>` shows the bank details and the order's status. Only someone with the token can open it.

## Engineering highlights

- **One schema, two databases.** `DATABASE_URL` picks the driver: a `file:` URL uses SQLite for local work, a `postgres://` URL uses Postgres in production. On Postgres, migrations run when the server starts (`prodMigrations`), because the Docker image has no CLI to run them by hand.
- **The server never trusts prices from the browser.** The cart stores no prices. `placeOrder` recalculates each line from the published product and its options, then copies title, options and price onto the order. Later product edits do not change old orders.
- **The server decides the delivery zone.** Zones are GeoJSON polygons in the settings. The server checks which polygon contains the customer's pin, so a customer cannot pick a cheaper zone than where they live.
- **Safe image import.** The import endpoint only accepts Taobao, Tmall and 1688 product links (`shop/src/lib/taobao.ts`) and only downloads images from Alibaba's image hosts over HTTPS, with no redirects, an 8 MB cap and a 15-second timeout. This stops the endpoint from being used to make the server fetch arbitrary URLs.
- **Abuse limits without extra services.** Orders, sign-ups, logins and address lookups have per-IP limits. The client IP comes from `X-Forwarded-For`, read from the right and skipping `TRUST_PROXY_HOPS` proxies, because the left-most value can be faked. Accounts never lock after failed logins, so nobody can lock another customer out on purpose.
- **Large uploads skip the server.** Images upload from the admin straight to Vercel Blob or S3 (`clientUploads`), because Vercel functions reject request bodies over 4.5 MB.

## Tech stack

| Layer | Tool | Why |
| --- | --- | --- |
| Web framework | Next.js 16 (App Router), React 19 | Server components and server actions keep data access on the server. |
| CMS and admin | Payload CMS 3 | Gives the admin UI, auth, access rules and REST/GraphQL from one config, inside the same Next.js app. |
| Database | SQLite (local), Postgres on Neon (production) | No database server needed for local work; managed Postgres in production. |
| File storage | Vercel Blob, or any S3-compatible bucket, or local disk | Chosen by env vars, so the same code runs on Vercel, a VPS or a laptop. |
| Map | Leaflet with OpenStreetMap tiles; Nominatim for addresses | Free and needs no API key. Address lookups go through the server, cached and limited to 1 request per second. |
| UI effects | [sakuga-vfx](https://github.com/finktheartist/sakuga-vfx) web components in `shop/public/sakuga-vfx` | Anime-style button, input and toast effects with no dependencies. |
| Image processing | sharp | Payload's image library; the seed script also uses it to draw the demo product images. |
| Tests | Vitest, Playwright | Integration and browser tests (see limitations). |
| Hosting | Vercel (region `sin1`) | Git push to `main` deploys. A Docker + Caddy setup for a VPS is also included. |

## Project layout

The app lives in `shop/`. The repo root holds the docs.

```
shop/
  src/app/(frontend)/   storefront pages and server actions (catalog, product, cart, checkout, orders, account)
  src/app/(payload)/    Payload admin, REST and GraphQL routes
  src/collections/      data models: products, categories, orders, customers, size guides, media, staff users
  src/globals/          shop settings: contact, bank, delivery zones, pricing
  src/endpoints/        the Taobao import endpoint
  src/components/       storefront UI; components/admin/ holds the import screen
  src/lib/              pricing, catalog queries, cart, orders and rate limits, customer auth, Taobao parsing, bookmarklet
  src/migrations/       Postgres migrations
  src/seed.ts           demo categories, products, bank details and delivery zones
  scripts/              SQLite → Postgres copy, staff password reset
  tests/                Vitest and Playwright tests
  deploy/               Docker Compose, Caddy and backup scripts for a VPS
DEPLOY.md               how production is set up (Vercel + Neon + Blob, or a VPS)
PLAN.md                 roadmap and open tasks (in Mongolian)
```

## Run it locally

You need Node.js 22.23.5+ or 24.22.3+ (see `engines` in `shop/package.json`) and pnpm 9 or newer. No database server is needed; SQLite writes to a file.

```bash
git clone https://github.com/azxxzak/anime_style_online_shop.git
cd anime_style_online_shop/shop
cp .env.example .env
```

Open `.env` and set `PAYLOAD_SECRET` to a long random value, for example the output of `openssl rand -hex 32`. Leave `DATABASE_URL=file:./shop.db`. Every variable is explained in [`shop/.env.example`](shop/.env.example).

```bash
pnpm install
pnpm payload run src/seed.ts
pnpm dev
```

- The seed adds demo categories, products, a demo bank account and a demo delivery zone. It skips anything that already exists.
- Open http://localhost:3000 for the shop.
- Open http://localhost:3000/admin and create the first staff account.
- For the import flow, set the yuan-to-tögrög exchange rate first: admin → **Дэлгүүрийн тохиргоо** (shop settings) → **Үнэ тооцоо** (pricing) tab. Without it, the import stops with an error.

### Tests

```bash
pnpm test:int
pnpm exec playwright install chromium
pnpm test:e2e
```

- `pnpm test:int` runs Vitest against the database in `.env`.
- `pnpm test:e2e` starts `pnpm dev` on port 3000 (or reuses a running one) and runs Playwright. The admin tests create a test staff user in the database from `.env`.
- `npx tsc --noEmit` type-checks the project.

## Status and limitations

- **Live** at https://anime-shop-tan.vercel.app with real products.
- **Payment is manual.** There is no payment gateway yet. Staff match bank transfers to order codes by hand. QPay or a bank API is planned.
- **The bookmarklet depends on Taobao's page layout.** When Taobao changes its pages, some fields stop copying (the price in particular). The import form says so and lets staff type the missing values. Product names are translated by hand; only option values are translated automatically.
- **Tests are thin.** They are still the Payload starter tests and do not cover the shop. Today `test:int` passes (1 test). `test:e2e` passes 2 of 4: the home-page test still expects the starter page, and the users-list test looks for an English heading.
- **`pnpm lint` fails** because the ESLint config imports `@eslint/eslintrc`, which is not installed. Type checking passes.
- **Rate limits live in memory.** They reset on restart and are not shared between server instances. Several instances would need a shared store such as Redis.
- **No self-service password reset.** The shop sends no email or SMS, so staff reset customer passwords in the admin, and `shop/scripts/reset-admin-password.sh` resets a staff password.
- **Starter leftovers** remain: `shop/src/app/my-route` and the MongoDB `shop/docker-compose.yml`.
- The home page logs a React "duplicate key" warning in development. It has not been tracked down yet.
