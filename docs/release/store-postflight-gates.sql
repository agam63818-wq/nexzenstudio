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

-- Match pg_proc.proargtypes by normalized type OID and ordinal position,
-- not formatted signatures that may contain parameter names. Only matched
-- functions reach aclexplode().
with expected(function_name, argument_types) as (
  values
    ('store_consume_guest_claim_rate_limit', ARRAY['text'::regtype::oid, 'integer'::regtype::oid, 'integer'::regtype::oid]::oid[]),
    ('store_claim_checkout_idempotency', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'integer'::regtype::oid]::oid[]),
    ('store_bind_checkout_idempotency', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'uuid'::regtype::oid]::oid[]),
    ('store_grant_entitlement', ARRAY['uuid'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_record_failed_payment', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_settle_captured_payment', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid, 'boolean'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_revoke_entitlement', ARRAY['uuid'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_record_refund_event', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_consume_guest_claim', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'timestamptz'::regtype::oid]::oid[]),
    ('store_replace_sales_page_blocks', ARRAY['uuid'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_release_coupon_reservation', ARRAY['uuid'::regtype::oid]::oid[]),
    ('store_reserve_coupon', ARRAY['text'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'bigint'::regtype::oid, 'bigint'::regtype::oid]::oid[]),
    ('store_release_coupon_after_failed_order', ARRAY[]::oid[])
), matched as (
  select e.function_name,
         e.argument_types,
         p.oid,
         p.proowner,
         p.prosecdef,
         p.proconfig,
         p.proacl
  from expected e
  join pg_proc p
    on p.pronamespace = 'public'::regnamespace
   and p.proname = e.function_name
   and p.pronargs = cardinality(e.argument_types)
   and not exists (
     select 1
     from (
       select actual.position, actual.type_oid, expected_type.type_oid
       from unnest(p.proargtypes::oid[]) with ordinality
         as actual(type_oid, position)
       full join unnest(e.argument_types) with ordinality
         as expected_type(type_oid, position)
         using (position)
       where actual.type_oid is distinct from expected_type.type_oid
     ) signature_mismatch
   )
), acl_entries as (
  select m.function_name,
         a.grantee,
         a.privilege_type
  from matched m
  cross join lateral aclexplode(
    case
      when m.proacl is null then acldefault('f', m.proowner)
      when array_ndims(m.proacl) = 1 then m.proacl
      else null::aclitem[]
    end
  ) a
), acl_state as (
  select m.function_name,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and a.grantee = 0), false) as public_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'anon'), false) as anon_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'authenticated'), false) as authenticated_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'service_role'), false) as service_role_execute,
         coalesce(bool_or(
           a.privilege_type = 'EXECUTE'
           and a.grantee <> 0
           and a.grantee <> m.proowner
           and r.rolname <> 'service_role'
         ), false) as unexpected_execute
  from matched m
  left join acl_entries a on a.function_name = m.function_name
  left join pg_roles r on r.oid = a.grantee
  group by m.function_name, m.proowner
), routines as (
  select e.function_name,
         e.argument_types,
         m.oid,
         m.proowner,
         m.prosecdef,
         m.proconfig,
         coalesce(a.public_execute, false) as public_execute,
         coalesce(a.anon_execute, false) as anon_execute,
         coalesce(a.authenticated_execute, false) as authenticated_execute,
         coalesce(a.service_role_execute, false) as service_role_execute,
         coalesce(a.unexpected_execute, false) as unexpected_execute
  from expected e
  left join matched m on m.function_name = e.function_name
  left join acl_state a on a.function_name = e.function_name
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
