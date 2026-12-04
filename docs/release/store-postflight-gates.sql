-- NexZen Studio Store release — machine-readable Store postflight gates
-- READ ONLY ONLY. The complete catalog verifier is also run; these checks make
-- the critical Store/RLS/function/policy invariants fail the workflow rather
-- than relying only on visual review of catalog output.

with required_tables(relation_name) as (
  values
    ('store_products'), ('store_product_components'), ('store_product_features'),
    ('store_product_delivery_items'), ('store_sales_pages'), ('store_sales_page_blocks'),
    ('store_sales_page_block_products'), ('store_customers'), ('store_product_access'),
    ('store_product_access_events'), ('store_guest_claim_tokens'),
    ('store_guest_claim_sessions'), ('store_guest_claim_rate_limits'), ('store_orders'),
    ('store_order_items'), ('store_payments'), ('store_refunds'), ('store_payment_events'),
    ('store_entitlements'), ('store_order_item_components'), ('store_checkout_idempotency'),
    ('store_coupons'), ('store_coupon_redemptions'), ('store_analytics_events'),
    ('store_settings')
)
select 'store_tables_rls', case when count(*) = 0 then '1' else '0' end
from required_tables r
left join pg_class c
  on c.relnamespace = 'public'::regnamespace
 and c.relname = r.relation_name
where c.oid is null or not c.relrowsecurity or c.relforcerowsecurity;

with expected(function_name, identity_arguments) as (
  values
    ('store_consume_guest_claim_rate_limit', 'text, integer, integer'),
    ('store_claim_checkout_idempotency', 'text, text, text, integer'),
    ('store_bind_checkout_idempotency', 'text, text, text, uuid'),
    ('store_grant_entitlement', 'uuid, uuid, uuid, uuid, text, text, text, uuid, text, text, text, text, jsonb'),
    ('store_record_failed_payment', 'text, text, text, text, bigint, text'),
    ('store_settle_captured_payment', 'text, text, text, text, bigint, text, boolean, jsonb'),
    ('store_revoke_entitlement', 'uuid, uuid, text'),
    ('store_record_refund_event', 'text, text, bigint, text'),
    ('store_consume_guest_claim', 'text, text, timestamptz'),
    ('store_replace_sales_page_blocks', 'uuid, jsonb'),
    ('store_release_coupon_reservation', 'uuid'),
    ('store_reserve_coupon', 'text, uuid, uuid, bigint, bigint'),
    ('store_release_coupon_after_failed_order', '')
), routines as (
  select e.function_name,
         e.identity_arguments,
         p.oid,
         p.proowner,
         p.prosecdef,
         p.proconfig,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and a.grantee = 0), false) as public_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'anon'), false) as anon_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'authenticated'), false) as authenticated_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'service_role'), false) as service_role_execute,
         coalesce(bool_or(
           a.privilege_type = 'EXECUTE'
           and a.grantee <> 0
           and a.grantee <> p.proowner
           and r.rolname <> 'service_role'
         ), false) as unexpected_execute
  from expected e
  left join pg_proc p
    on p.pronamespace = 'public'::regnamespace
   and p.proname = e.function_name
   and pg_get_function_identity_arguments(p.oid) = e.identity_arguments
  left join lateral aclexplode(
    case when p.oid is null then '{}'::aclitem[]
         else coalesce(p.proacl, acldefault('f', p.proowner))
    end
  ) a on true
  left join pg_roles r on r.oid = a.grantee
  group by e.function_name, e.identity_arguments, p.oid, p.proowner, p.prosecdef, p.proconfig
)
select 'store_security_regression', case when count(*) = 13 and bool_and(
    oid is not null
    and prosecdef
    and pg_get_userbyid(proowner) in ('postgres', 'supabase_admin')
    and coalesce(proconfig, ARRAY[]::text[]) @> ARRAY['search_path=pg_catalog, public, pg_temp']
    and service_role_execute
    and not public_execute
    and not anon_execute
    and not authenticated_execute
    and not unexpected_execute
  ) then '1' else '0' end
from routines;

with expected(policy_name, schema_name, relation_name) as (
  values
    ('store_products_public_read', 'public', 'store_products'),
    ('store_products_admin_all', 'public', 'store_products'),
    ('store_product_components_public_read', 'public', 'store_product_components'),
    ('store_product_components_admin_all', 'public', 'store_product_components'),
    ('store_product_features_public_read', 'public', 'store_product_features'),
    ('store_product_features_admin_all', 'public', 'store_product_features'),
    ('store_delivery_items_admin_all', 'public', 'store_product_delivery_items'),
    ('store_sales_pages_public_read', 'public', 'store_sales_pages'),
    ('store_sales_pages_admin_all', 'public', 'store_sales_pages'),
    ('store_sales_page_blocks_public_read', 'public', 'store_sales_page_blocks'),
    ('store_sales_page_blocks_admin_all', 'public', 'store_sales_page_blocks'),
    ('store_sales_page_products_public_read', 'public', 'store_sales_page_block_products'),
    ('store_sales_page_products_admin_all', 'public', 'store_sales_page_block_products'),
    ('store_customers_buyer_read', 'public', 'store_customers'),
    ('store_customers_admin_all', 'public', 'store_customers'),
    ('store_product_access_buyer_read', 'public', 'store_product_access'),
    ('store_product_access_admin_read', 'public', 'store_product_access'),
    ('store_product_access_admin_insert', 'public', 'store_product_access'),
    ('store_product_access_admin_update', 'public', 'store_product_access'),
    ('store_access_events_admin_read', 'public', 'store_product_access_events'),
    ('store_access_events_admin_insert', 'public', 'store_product_access_events'),
    ('store_delivery_items_public_preview', 'public', 'store_product_delivery_items'),
    ('store_delivery_items_authenticated_buyer_read', 'public', 'store_product_delivery_items'),
    ('store_public_assets_read', 'storage', 'objects'),
    ('store_private_assets_admin_read', 'storage', 'objects'),
    ('store_orders_buyer_read', 'public', 'store_orders'),
    ('store_orders_admin_read', 'public', 'store_orders'),
    ('store_orders_admin_update', 'public', 'store_orders'),
    ('store_order_items_buyer_read', 'public', 'store_order_items'),
    ('store_order_items_admin_read', 'public', 'store_order_items'),
    ('store_payments_admin_read', 'public', 'store_payments'),
    ('store_payments_admin_update', 'public', 'store_payments'),
    ('store_refunds_admin_read', 'public', 'store_refunds'),
    ('store_payment_events_admin_read', 'public', 'store_payment_events'),
    ('store_entitlements_buyer_read', 'public', 'store_entitlements'),
    ('store_entitlements_admin_read', 'public', 'store_entitlements'),
    ('store_entitlements_admin_update', 'public', 'store_entitlements'),
    ('store_coupons_admin_all', 'public', 'store_coupons'),
    ('store_coupon_redemptions_admin_read', 'public', 'store_coupon_redemptions'),
    ('store_analytics_events_admin_read', 'public', 'store_analytics_events'),
    ('store_settings_admin_all', 'public', 'store_settings')
)
select 'store_policy_missing', count(*)::text
from expected e
left join pg_policies p
  on p.schemaname = e.schema_name
 and p.tablename = e.relation_name
 and p.policyname = e.policy_name
where p.policyname is null;

with expected(policy_name, schema_name, relation_name) as (
  values
    ('store_products_public_read', 'public', 'store_products'),
    ('store_products_admin_all', 'public', 'store_products'),
    ('store_product_components_public_read', 'public', 'store_product_components'),
    ('store_product_components_admin_all', 'public', 'store_product_components'),
    ('store_product_features_public_read', 'public', 'store_product_features'),
    ('store_product_features_admin_all', 'public', 'store_product_features'),
    ('store_delivery_items_admin_all', 'public', 'store_product_delivery_items'),
    ('store_sales_pages_public_read', 'public', 'store_sales_pages'),
    ('store_sales_pages_admin_all', 'public', 'store_sales_pages'),
    ('store_sales_page_blocks_public_read', 'public', 'store_sales_page_blocks'),
    ('store_sales_page_blocks_admin_all', 'public', 'store_sales_page_blocks'),
    ('store_sales_page_products_public_read', 'public', 'store_sales_page_block_products'),
    ('store_sales_page_products_admin_all', 'public', 'store_sales_page_block_products'),
    ('store_customers_buyer_read', 'public', 'store_customers'),
    ('store_customers_admin_all', 'public', 'store_customers'),
    ('store_product_access_buyer_read', 'public', 'store_product_access'),
    ('store_product_access_admin_read', 'public', 'store_product_access'),
    ('store_product_access_admin_insert', 'public', 'store_product_access'),
    ('store_product_access_admin_update', 'public', 'store_product_access'),
    ('store_access_events_admin_read', 'public', 'store_product_access_events'),
    ('store_access_events_admin_insert', 'public', 'store_product_access_events'),
    ('store_delivery_items_public_preview', 'public', 'store_product_delivery_items'),
    ('store_delivery_items_authenticated_buyer_read', 'public', 'store_product_delivery_items'),
    ('store_public_assets_read', 'storage', 'objects'),
    ('store_private_assets_admin_read', 'storage', 'objects'),
    ('store_orders_buyer_read', 'public', 'store_orders'),
    ('store_orders_admin_read', 'public', 'store_orders'),
    ('store_orders_admin_update', 'public', 'store_orders'),
    ('store_order_items_buyer_read', 'public', 'store_order_items'),
    ('store_order_items_admin_read', 'public', 'store_order_items'),
    ('store_payments_admin_read', 'public', 'store_payments'),
    ('store_payments_admin_update', 'public', 'store_payments'),
    ('store_refunds_admin_read', 'public', 'store_refunds'),
    ('store_payment_events_admin_read', 'public', 'store_payment_events'),
    ('store_entitlements_buyer_read', 'public', 'store_entitlements'),
    ('store_entitlements_admin_read', 'public', 'store_entitlements'),
    ('store_entitlements_admin_update', 'public', 'store_entitlements'),
    ('store_coupons_admin_all', 'public', 'store_coupons'),
    ('store_coupon_redemptions_admin_read', 'public', 'store_coupon_redemptions'),
    ('store_analytics_events_admin_read', 'public', 'store_analytics_events'),
    ('store_settings_admin_all', 'public', 'store_settings')
)
select 'store_policy_unexpected', count(*)::text
from pg_policies p
where (
    (p.schemaname = 'public' and p.tablename like 'store_%')
    or (p.schemaname = 'storage' and p.tablename = 'objects' and p.policyname like 'store_%')
  )
  and not exists (
    select 1
    from expected e
    where e.schema_name = p.schemaname
      and e.relation_name = p.tablename
      and e.policy_name = p.policyname
  );
