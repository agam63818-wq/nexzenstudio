import 'server-only';

/**
 * Test checkout runs inside the existing Production deployment, but its
 * commerce data plane is a different Supabase project. The Production URL is
 * deliberately not replaced; this module validates the two projects before a
 * Test Mode route can do any commerce work.
 */
export function supabaseProjectRefFromUrl(value = process.env.NEXT_PUBLIC_SUPABASE_URL) {
  const raw = value?.trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    const match = url.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function productionSupabaseProjectRef() {
  return supabaseProjectRefFromUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function testSupabaseProjectRef() {
  return supabaseProjectRefFromUrl(process.env.STORE_TEST_SUPABASE_URL);
}

function configuredTestBuyerEmails() {
  return (process.env.STORE_TEST_BUYER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Test checkout is a separate data plane, not a replacement for Production.
 * This check intentionally runs before a Test Supabase client is created.
 */
export function isTestCheckoutConfigured() {
  const productionRef = productionSupabaseProjectRef();
  const configuredProductionRef = process.env.STORE_PRODUCTION_SUPABASE_PROJECT_REF?.trim();
  const testRef = testSupabaseProjectRef();
  const configuredTestRef = process.env.STORE_TEST_SUPABASE_PROJECT_REF?.trim();
  const currentProjectRef = productionRef;
  const productionProjectRef = configuredProductionRef;
  const testProjectRef = testRef;
  const projectsAreSame = currentProjectRef === testProjectRef;
  const projectsDiffer = testRef !== productionRef;
  const mode = process.env.RAZORPAY_MODE?.trim().toLowerCase() || 'test';

  return process.env.STORE_TEST_CHECKOUT_ENABLED === 'true'
    && mode === 'test'
    && Boolean(currentProjectRef)
    && Boolean(productionProjectRef)
    && currentProjectRef === productionProjectRef
    && Boolean(testProjectRef)
    && Boolean(configuredTestRef)
    && testProjectRef === configuredTestRef
    && projectsDiffer
    && !projectsAreSame
    && testProjectRef !== productionProjectRef
    && Boolean(process.env.STORE_TEST_SUPABASE_SERVICE_ROLE_KEY)
    && configuredTestBuyerEmails().length > 0;
}

/** Backwards-compatible name retained for the full Store safety contract. */
export function isIsolatedRazorpayTestEnvironment() {
  return isTestCheckoutConfigured();
}

export function isTestBuyerEmailAllowed(email: string) {
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized) && configuredTestBuyerEmails().includes(normalized);
}

export function getTestEnvironmentDiagnostic() {
  const productionRef = productionSupabaseProjectRef();
  const configuredProductionRef = process.env.STORE_PRODUCTION_SUPABASE_PROJECT_REF?.trim();
  const testRef = testSupabaseProjectRef();
  const configuredTestRef = process.env.STORE_TEST_SUPABASE_PROJECT_REF?.trim();

  if (!productionRef || !testRef || !configuredProductionRef || !configuredTestRef) {
    return 'Test checkout requires separate Production and Test Supabase project configuration.';
  }
  if (productionRef !== configuredProductionRef || testRef !== configuredTestRef || testRef === productionRef) {
    return 'Test checkout is blocked because its Supabase project is not isolated from the Production project.';
  }
  if (!process.env.STORE_TEST_SUPABASE_SERVICE_ROLE_KEY) {
    return 'Test checkout requires a server-only Test Supabase service-role key.';
  }
  if (!configuredTestBuyerEmails().length) {
    return 'Test checkout requires an authorized Test Mode buyer email allowlist.';
  }
  if (process.env.STORE_TEST_CHECKOUT_ENABLED !== 'true') {
    return 'Test checkout is disabled by the deployment feature flag.';
  }
  return 'Test checkout isolation is ready; provider credentials and the private delivery precondition still require separate verification.';
}
