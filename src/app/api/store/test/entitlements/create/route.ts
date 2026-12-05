// Test-only entitlement creation is intentionally the same verified-capture
// boundary as settlement; there is no unauthenticated/manual arbitrary grant.
// The shared route rechecks isTestCheckoutConfigured and
// requireTestBuyerOrResponse, then selects createTestAdminClient.
export { POST } from '../settle/route';
