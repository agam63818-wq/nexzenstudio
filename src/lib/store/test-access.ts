import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { isTestBuyerEmailAllowed, isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { normalizeEmail, isValidEmail } from '@/lib/store/security';
import type { StoreCommerceContext } from '@/lib/store/commerce';

type ProductionAuthUser = {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
};

export type AuthorizedTestBuyer = {
  user: ProductionAuthUser;
  email: string;
  testCustomerId: string;
  context: StoreCommerceContext;
};

export async function getAuthorizedProductionTestUser() {
  if (!isTestCheckoutConfigured()) throw new Error('Test Mode is not enabled or its isolated server configuration is incomplete.');

  const authClient = await createClient();
  const { data, error } = await authClient.auth.getUser();
  if (error) throw error;
  const user = data.user as ProductionAuthUser | null;
  if (!user) throw new Error('Sign in with the authorized Production account before using Test Mode.');
  if (!user.email_confirmed_at) throw new Error('Confirm the Production account email before using Test Mode.');

  const email = normalizeEmail(user.email ?? '');
  if (!isValidEmail(email) || !isTestBuyerEmailAllowed(email)) {
    throw new Error('This account is not authorized for Test Mode checkout.');
  }
  return { user, email };
}

/**
 * The Test project has its own auth.users table. Never put the Production Auth
 * UUID into store_customers.user_id (it has a foreign key to Test auth.users).
 * Instead, keep a service-role-only mapping from the Production identity to a
 * Test customer that remains a guest-shaped commerce identity.
 */
export async function isAuthorizedTestBuyer() {
  try {
    await getAuthorizedProductionTestUser();
    return true;
  } catch {
    return false;
  }
}

export async function ensureTestCustomerIdentity(
  admin: ReturnType<typeof createTestAdminClient>,
  productionUser: ProductionAuthUser,
  email: string,
) {
  const { data: mapping, error: mappingError } = await admin
    .from('store_test_customer_identities')
    .select('test_customer_id,email_normalized')
    .eq('production_user_id', productionUser.id)
    .maybeSingle();
  if (mappingError) throw mappingError;

  if (mapping) {
    if (mapping.email_normalized !== email) throw new Error('The Test identity email does not match the authorized Production account.');
    const { data: mappedCustomer, error: mappedCustomerError } = await admin
      .from('store_customers')
      .select('id,email_normalized,user_id,customer_type')
      .eq('id', mapping.test_customer_id)
      .maybeSingle();
    if (mappedCustomerError) throw mappedCustomerError;
    if (!mappedCustomer || mappedCustomer.email_normalized !== email || mappedCustomer.user_id !== null || mappedCustomer.customer_type !== 'guest') {
      throw new Error('The isolated Test customer identity is invalid.');
    }
    return mappedCustomer.id;
  }

  const { data: emailMapping, error: emailMappingError } = await admin
    .from('store_test_customer_identities')
    .select('production_user_id')
    .eq('email_normalized', email)
    .maybeSingle();
  if (emailMappingError) throw emailMappingError;
  if (emailMapping && emailMapping.production_user_id !== productionUser.id) {
    throw new Error('This Test buyer email is already mapped to another Production identity.');
  }

  const { data: existingCustomer, error: existingCustomerError } = await admin
    .from('store_customers')
    .select('id,email_normalized,user_id,customer_type')
    .eq('email_normalized', email)
    .maybeSingle();
  if (existingCustomerError) throw existingCustomerError;
  if (existingCustomer && (existingCustomer.user_id !== null || existingCustomer.customer_type !== 'guest')) {
    throw new Error('The Test customer record is linked to a Test Auth identity and cannot be reused for Production Auth.');
  }

  let customerId = existingCustomer?.id;
  if (!customerId) {
    const { data: insertedCustomer, error: insertCustomerError } = await admin
      .from('store_customers')
      .insert({ email_normalized: email, customer_type: 'guest', user_id: null })
      .select('id')
      .single();
    if (insertCustomerError) {
      if (insertCustomerError.code !== '23505') throw insertCustomerError;
      const { data: concurrentCustomer, error: concurrentCustomerError } = await admin
        .from('store_customers')
        .select('id,user_id,customer_type')
        .eq('email_normalized', email)
        .single();
      if (concurrentCustomerError) throw concurrentCustomerError;
      if (concurrentCustomer.user_id !== null || concurrentCustomer.customer_type !== 'guest') throw new Error('The Test customer record is invalid.');
      customerId = concurrentCustomer.id;
    } else {
      customerId = insertedCustomer.id;
    }
  }

  const { data: insertedMapping, error: insertMappingError } = await admin
    .from('store_test_customer_identities')
    .insert({
      production_user_id: productionUser.id,
      test_customer_id: customerId,
      email_normalized: email,
    })
    .select('test_customer_id')
    .single();
  if (!insertMappingError) return insertedMapping.test_customer_id;
  if (insertMappingError.code !== '23505') throw insertMappingError;

  const { data: concurrentMapping, error: concurrentMappingError } = await admin
    .from('store_test_customer_identities')
    .select('test_customer_id,email_normalized')
    .eq('production_user_id', productionUser.id)
    .single();
  if (concurrentMappingError) throw concurrentMappingError;
  if (concurrentMapping.email_normalized !== email) throw new Error('The Test identity email does not match the authorized Production account.');
  return concurrentMapping.test_customer_id;
}

export async function requireAuthorizedTestBuyer(): Promise<AuthorizedTestBuyer> {
  const { user, email } = await getAuthorizedProductionTestUser();
  const admin = createTestAdminClient();
  const testCustomerId = await ensureTestCustomerIdentity(admin, user, email);
  return {
    user,
    email,
    testCustomerId,
    context: { admin, testCustomerId, skipAnalytics: true },
  };
}
