# Razorpay Test Mode payment-to-product delivery audit

Date: 2026-12-03 UTC

This is an audit of the repository implementation on `main` after PR #31. It is not evidence of a successful provider transaction. No Razorpay request, Supabase migration, Storage mutation, production configuration change or real-money transaction was run during this UX task.

## Boundary and evidence

The repository has two payment paths:

1. **Full commerce path** (`/api/store/checkout/*` and the webhook route): server-authoritative catalog price, customer/order snapshots, checkout idempotency, provider signature and captured-status checks, atomic `store_settle_captured_payment`, entitlements/access, signed delivery and refund state transitions.
2. **Razorpay Test verification path** (`/api/store/test-payment/*`): creates a server-bound Test order for the approved fixture and verifies the provider signature/status, but this release intentionally does not persist an order, payment, entitlement or download. It is therefore a verification harness, not a complete purchase-to-delivery flow.

The second boundary means the application is **not ready to claim Test Mode payment-to-product delivery readiness** until the staging fixture is enabled and the Test path is either wired to the full commerce settlement or explicitly accepted as verification-only.

## Scenario matrix

| Scenario | Code/audit point | Evidence status |
| --- | --- | --- |
| Actual database product price | Full checkout reads `store_products.price_paise`; Test fixture reads the approved published row and checks its price. | Static contract covered; live DB not run |
| Server signature verification | Checkout verifies HMAC over the server-stored provider order; Test path verifies the Test order and payment signature. | Static contract covered; live provider not run |
| Provider captured status | Server fetches the provider payment and requires matching payment id, order id, amount, currency and `captured`. | Static contract covered; live provider not run |
| Atomic settlement | `store_settle_captured_payment` locks and updates payment/order plus entitlement/access grant in one DB transaction. | Migration contract covered; SQL not applied |
| Exactly one order/purchase/entitlement | Checkout idempotency and database grant keys protect retries; duplicate settlement returns `duplicate`. | Static contract covered; concurrency not run |
| Duplicate verify/webhook | Unique provider event/payment keys and settlement duplicate handling cover both callback paths. | Static contract covered; duplicate callbacks not sent |
| Failed payment | Signed `payment.failed` records a failed attempt; the Test harness can inspect a provider failed payment. | Static contract covered; provider fixture not run |
| Pending/cancelled payment | Cancelled order remains unverified; settlement only accepts captured status and guarded order transitions. | Static contract covered; provider fixture not run |
| Forged signature/order/payment | Browser ids are compared with the server order, HMAC is constant-time, and provider payment is fetched server-side. | Static contract covered; forged requests not sent |
| Refresh/retry delivery | Idempotent settlement plus `/api/store/download` re-checks customer, active access and entitlement before issuing a five-minute signed URL. | Static contract covered; browser retry not run |
| Cross-buyer isolation | Download queries customer-specific active access and entitlement, then only the requested buyer-only item. | Static contract covered; two-customer fixture not run |
| Refunds | Refund webhooks record cumulative amounts and revoke entitlements/access according to refund state. | Static contract covered; Razorpay refund not run |
| Guest recovery | Guest claim uses single-use, expiring claim/session records and does not reveal linked accounts. | Static contract covered; email/Auth fixture not run |
| PDF/private file delivery | Signed upload intent, Storage metadata verification, product-scoped `store-private` path and signed download exist. | Static contract covered; Storage fixture not run |
| HTTPS-link delivery | Save, publish, public filtering, checkout validation and protected redirect share the HTTPS-only rule. | Local pure/security tests run |

## Required staging run before readiness

A safe Preview/staging run still needs to execute, with Razorpay `rzp_test_` credentials and the already reconciled Store schema:

1. Seed one published product from the new admin form with a real `price_paise`, one PDF in `store-private`, and one HTTPS buyer link.
2. Confirm the server-created provider amount equals the database price, not a browser amount.
3. Complete a Razorpay Test payment, submit the callback twice, replay the signed captured webhook, and verify one order, one payment settlement and one entitlement/access record.
4. Exercise failed, pending/cancelled and forged order/signature/payment payloads and confirm no entitlement is created.
5. Refresh/retry the buyer library, attempt the same item as another customer, and verify only the entitled customer receives a short-lived signed URL or protected HTTPS redirect.
6. Create a partial and full Test refund, replay refund events, and verify cumulative/refund state and entitlement revocation.
7. Request guest recovery, verify expiry and single-use behavior, then confirm account linking does not cross customer identities.

## Read-only connected Supabase check

A read-only check of the connected `nexzenstudio` Supabase project was performed on 2026-12-03 UTC; no rows, Storage objects, secrets, migrations or settings were changed.

- The project reported healthy database, REST and Storage services.
- The database contains the Store relations and the two expected buckets. `store-public` is public with a 10 MiB image policy; `store-private` is non-public with a 500 MiB approved-file policy.
- There is one Store product, currently a draft, and one delivery row. There are zero published products, orders, payments, entitlements or product-access records. The delivery row is a `public_preview` PDF row without a buyer-only object path, so it is not evidence of a purchasable product.
- Supabase's migration ledger currently lists the CMS migrations through `0010` plus the guest-claim clock fix, but not the repository's prepared Store migrations `0011`–`0017`. The relations existing outside that ledger must be reconciled before applying or claiming the prepared migration history is live.

This read-only result confirms the safety boundary but not a payment or delivery transaction. Until the staging run above has passed, the final release report must say **payment-to-product delivery is unverified**. Live Razorpay mode and Production deployment remain prohibited for this task.
