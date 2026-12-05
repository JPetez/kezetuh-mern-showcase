# Kezetuh MERN Showcase

A portfolio version of the Kezetuh storefront and bakery management Studio, built with MongoDB, Express, React, and Node.js. The showcase lives in its own Git repository; it is separate from the business website and contains no database credentials or backup files.

## Stack

- React and Vite storefront
- Express API on Node.js
- MongoDB with Mongoose models
- Shared JavaScript business rules for catalog, checkout, recipes, stock, and production
- Optional Cloudflare Workers adapter and R2 media storage

## Features

- Product catalog, product pages, and checkout
- Admin Studio for products, orders, recipes, inventory, production, reminders, and finance
- Image upload and media serving
- MongoDB record models with conflict-aware saves
- Local demo mode backed by an isolated in-memory MongoDB

## Run the demo

Install a current Node.js LTS release, then run:

```sh
npm install
npm run demo
```

Open the Vite address printed in the terminal. The API runs on `http://localhost:4000`. Demo data is generated from the bundled catalog and is discarded when the demo stops. No Atlas account or business database is needed for this local demo.

## Connect a local MongoDB

Copy `.env.example` to `.env`, set `MONGODB_URI` to a database you control, and run `npm run dev`. Keep `.env` private; it is ignored by Git. Never use a production database for development or import scripts.

The D1 migration scripts are optional tools for a developer who has a separate SQL backup. Backups are not included in this repository; keep them outside Git and set `D1_BACKUP_DIR` locally if needed.

## Project layout

| Path | Purpose |
| --- | --- |
| `client/` | React storefront and Studio interface |
| `server/src/` | Express app, database models, API routes, and Worker adapter |
| `shared/` | Catalog and reusable business logic |
| `site-live/` | Public storefront assets used by the React rebuild |

