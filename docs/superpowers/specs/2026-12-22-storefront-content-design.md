# Storefront content, correct pricing and shop UX

Approved by the owner 2026-12-22 ("Build all three").

## Why
The shop is live. The owner must be able to change what customers see without a
developer, and customers must be charged what the admin says.

## Approaches considered
1. **One "Storefront Content" admin page with tabs (chosen).** Fixed layout, every
   text/photo/link/list editable.
2. Stretch the Promotions slots: only suits banners, not lists, FAQs or policies.
3. Drag-and-drop page builder: far more work, and easy to break the design.

## Design
**Pricing.** `App\Services\OrderPricing` is the only place totals are computed.
`POST /api/cart/quote` shows them in the cart; `POST /api/orders` recomputes them and
ignores client prices. Money is in pesewas. Covers packaging (per item), delivery
area fee and minimum, coupons (percent / fixed / free_delivery, min order, expiry,
usage limit) and an optional free-delivery threshold (0 = off). New shop pages send
`expected_total`; a mismatch is refused so nobody is charged a surprise amount.

**Content.** Defaults live in `backend/resources/storefront-defaults.json`, mirrored
in the shop (a test keeps them equal). Edits are stored per section in
`storefront_sections` and merged over the defaults by `GET /api/storefront`. Existing
Promotions are carried over by migration. The shop bakes the current content in at
build time and refreshes it on load.

**Contact.** `POST /api/contact` stores messages; Admin → Contact Messages.

**Shop UX.** Two products per row on phones, collapsible filters, compact hero, no
splash, category photos, stars only for products with approved reviews.

## Not in scope
Form labels ("Full Name"), a page builder, online card/MoMo payment.
