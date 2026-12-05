import 'server-only';

/**
 * Full Store checkout is Test Mode-only in this release. The provider mode
 * check is not enough on its own: a Test Mode payment written to the live
 * Supabase project could still create a real customer's entitlement. Require
 * an explicitly named, different Supabase project for every enabled test
 * deployment so commerce rows, customers, access records and private assets
 * cannot share the production database.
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

function configuredTestBuyerEmails() {
  return (process.env.STORE_TEST_BUYER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Returns true only when the current Supabase URL is the explicitly approved
 * Test Mode project, not the protected production project. The buyer allowlist
 * keeps a public test deployment from becoming an unaudited test-order sink.
 */
export function isIsolatedRazorpayTestEnvironment() {
  const currentProjectRef = supabaseProjectRefFromUrl();
  const testProjectRef = process.env.STORE_TEST_SUPABASE_PROJECT_REF?.trim();
  const productionProjectRef = process.env.STORE_PRODUCTION_SUPABASE_PROJECT_REF?.trim();
  const mode = process.env.RAZORPAY_MODE?.trim().toLowerCase() || 'test';

  return mode === 'test'
    && Boolean(currentProjectRef)
    && Boolean(testProjectRef)
    && Boolean(productionProjectRef)
    && currentProjectRef === testProjectRef
    && testProjectRef !== productionProjectRef
    && configuredTestBuyerEmails().length > 0;
}

export function isTestBuyerEmailAllowed(email: string) {
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized) && configuredTestBuyerEmails().includes(normalized);
}

export function getTestEnvironmentDiagnostic() {
  const currentProjectRef = supabaseProjectRefFromUrl();
  const testProjectRef = process.env.STORE_TEST_SUPABASE_PROJECT_REF?.trim();
  const productionProjectRef = process.env.STORE_PRODUCTION_SUPABASE_PROJECT_REF?.trim();

  if (!currentProjectRef || !testProjectRef || !productionProjectRef) {
    return 'Test checkout requires an explicitly configured Test Mode Supabase project and a separate protected production project reference.';
  }
  if (currentProjectRef !== testProjectRef || testProjectRef === productionProjectRef) {
    return 'Test checkout is blocked because the configured Supabase project is not isolated from the protected production project.';
  }
  if (!configuredTestBuyerEmails().length) {
    return 'Test checkout requires an authorized Test Mode buyer email allowlist.';
  }
  return 'Test checkout isolation is ready; provider credentials and the private delivery precondition still require separate verification.';
}
