# Kakaw

[![CI](https://github.com/Argorr/kakaw/actions/workflows/ci.yml/badge.svg)](https://github.com/Argorr/kakaw/actions/workflows/ci.yml)

A Shopify store for **Kakaw**, a fictional French chocolatier (the name is the Maya word for cacao). Portfolio project: the brand, the products and the photos are invented; the theme, the app, the markets and the checkout are real Shopify.

The theme is written **from scratch** in Liquid (Online Store 2.0), with no starter theme. A small serverless app adds the Shopify Functions, the checkout block and the theme app blocks.

**Case study: [claude.ai/artifact/EzejgoUwNoAwC1bg3j5HeJ](https://claude.ai/artifact/EzejgoUwNoAwC1bg3j5HeJ)** · **Demo: [kakaw-n9vbjmv2.myshopify.com](https://kakaw-n9vbjmv2.myshopify.com)**, password `autwup` (Shopify development store; test card number `1` at checkout).

![Kakaw homepage](design/case-study/shots/home-hero.jpg)

## What it does

- **Three markets, two languages**: France (EUR), United Kingdom (GBP) and Switzerland (CHF), in French and British English. A country and language picker in the header; prices, the free shipping threshold and the prices written inside section text follow the visitor's currency. Shipping rates and free shipping thresholds are set per market.
- **Compose your own box**: pick 9 or 16 chocolates from 12 flavours on one page. A **Shopify Function** takes 5 % off the box of 9 and 10 % off the box of 16; the tiers are stored in the discount's metafield, not in the code.
- **Monthly subscription**: "La boîte du mois" can be bought once or every month at −10 %, through a selling plan created by the app. The product page switches price with the option. Renewals are **not charged**: the app has no server, and the subscription contract scopes are protected, so this part stops at the first order.
- **Limited editions**: two numbered editions with a countdown, one copy per order, and an end date the merchant sets on the product. The day after, the product page shows "Edition ended", the edition leaves the homepage, and a **validation Function** blocks the cart and the checkout if it is still in someone's basket.
- **Gift message at checkout**: a **checkout UI extension** below the shipping address ("This is a gift" and a 200-character message), saved on the cart and copied onto the order.
- **Branded checkout**: the Shopify checkout and customer account pages use the theme's colours, fonts and wordmark, set by a script through the checkout branding API.
- **Theme app blocks**: the box discount and the gift message also appear in the theme as app blocks the merchant can move in the theme editor.
- **Cart drawer** with a free shipping bar, opened after each add to cart; the full cart page works without JavaScript.
- **Product page**: built from **theme blocks** the merchant can reorder in the theme editor (description, key figures, allergens, storage, free text, app blocks); size buttons with live price, key figures (cacao %, weight, origin), allergen icons with the ingredient that brings each allergen, storage notes, recipes from the journal that use the product.
- **Journal with recipes**: articles tabbed by tag, recipe pages with ingredients, numbered steps and the chocolates used.
- **Search**: suggestions while typing in the header, and a results page.
- **Steady hover zoom**: product photos zoom through a `<canvas>` redrawn on each frame, because a CSS `transform` zoom jitters in Firefox.

## Stack

- Theme: Liquid, JSON templates, sections and blocks, plain CSS (`assets/base.css`) and small custom elements in vanilla JavaScript. `shopify theme check`: 0 errors, run with the Function tests by GitHub Actions on every push.
- App (`app/`): Shopify Functions in JavaScript (Discount API and Cart and Checkout Validation API, tested with Vitest), a checkout UI extension (Preact), a theme app extension. No server.
- Store setup as code (`scripts/`): Node.js scripts on the Admin GraphQL API create the 28 products, collections, metafield definitions, menus, journal articles, markets, shipping rates and the 329 English translations. Each one can be run again: it updates instead of duplicating.

## Performance

Lighthouse 12 on the live store, three runs per page (5 December 2026): **100** for accessibility, best practices and SEO on the homepage, a product, the box builder and a collection; performance **87–99** on mobile and **93–100** on desktop.

## Project layout

- `theme/`: the Liquid theme (`sections/`, `blocks/`, `snippets/`, `templates/`, `locales/` in French and English)
- `app/extensions/remise-coffret`: discount Function for the box
- `app/extensions/editions-terminees`: validation Function for ended editions
- `app/extensions/message-cadeau`: checkout extension
- `app/extensions/kakaw-blocs`: theme app blocks
- `catalogue/`: product data, French content, English translations, image prompts
- `scripts/`: store setup scripts, and browser tests driven through WebDriver BiDi in headless Firefox (`test-*.mjs`)
- `photos/`: product and page photos (free stock photos, credits in `photos/CREDITS.md`, and AI-generated images)
- `recherche/`: design explorations (palettes, fonts, buttons, hero options)
- `design/case-study`: source of the case study page and its screenshots

## Run it

Requirements: Node.js 22 or 24, Shopify CLI, and a Shopify development store.

```bash
# Theme preview
cd theme
shopify theme dev --store <your-store>.myshopify.com

# Store content
shopify store auth --store <your-store>.myshopify.com --scopes write_products,write_files,write_publications,write_inventory,read_locations,write_online_store_navigation,write_content,write_locales,write_markets,write_translations,write_shipping,read_checkout_branding_settings,write_checkout_branding_settings
node scripts/catalogue.mjs
node scripts/journal.mjs
node scripts/marches.mjs
node scripts/traductions.mjs
node scripts/checkout.mjs

# App
cd app
npm install
npx shopify app deploy
```

---

Kakaw is a fictional brand created for this portfolio. No chocolate is sold.
