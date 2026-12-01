import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('RUNNING SYNCLY NETWORK IDLE & SUBSCRIPTION OPTIMIZATION SUITE');
console.log('================================================================');

let passed = 0;
let failed = 0;

function test(desc: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${desc}`);
    passed++;
  } catch (err: any) {
    console.error(`[FAIL] ${desc}`);
    console.error(`       Error: ${err.message}`);
    failed++;
  }
}

const authCtx = fs.readFileSync(path.resolve('lib/context/AuthContext.tsx'), 'utf8');
const wsCtx = fs.readFileSync(path.resolve('lib/context/WorkspaceContext.tsx'), 'utf8');
const apiClient = fs.readFileSync(path.resolve('src/lib/api.ts'), 'utf8');
const sbClient = fs.readFileSync(path.resolve('lib/supabase/client.ts'), 'utf8');
const netDiag = fs.readFileSync(path.resolve('lib/diagnostics/networkMonitor.ts'), 'utf8');

test('1. AuthContext does not depend on activeTenant?.id in refreshSession or main auth effect', () => {
  assert(!authCtx.includes('[fetchProfileAndTenant, activeTenant?.id'), 'refreshSession must not depend on activeTenant?.id');
  assert(!authCtx.includes('[refreshSession, fetchProfileAndTenant, activeTenant?.id'), 'Main auth useEffect must not depend on activeTenant?.id');
  assert(authCtx.includes("event !== 'TOKEN_REFRESHED'"), 'AuthContext must skip redundant profile/membership refetch on routine TOKEN_REFRESHED');
});

test('2. WorkspaceContext does not register duplicate onAuthStateChange listener', () => {
  assert(!wsCtx.includes('onAuthStateChange('), 'WorkspaceContext must not register a duplicate onAuthStateChange listener');
  assert(wsCtx.includes('inFlightMembershipsRef'), 'WorkspaceContext must deduplicate concurrent refreshMemberships calls');
  assert(wsCtx.includes('if (idChanged)'), 'WorkspaceContext must only dispatch workspace-changed when active community ID changes');
  assert(wsCtx.includes('visibilitychange'), 'WorkspaceContext must pause presence tracking when tab is hidden');
});

test('3. SynclyApiClient guards reconnectRealtime and supports AbortSignal', () => {
  assert(apiClient.includes('realtimeChannelTopic'), 'SynclyApiClient must avoid tearing down and re-subscribing identical Realtime topics');
  assert(apiClient.includes('signal?: AbortSignal'), 'SynclyApiClient must support AbortSignal cancellation');
});

test('4. lib/supabase/client.ts returns singleton browser client', () => {
  assert(sbClient.includes("from '@/lib/supabase.ts'"), 'lib/supabase/client.ts must return the singleton supabase instance');
  assert(!sbClient.includes('createBrowserClient('), 'lib/supabase/client.ts must not instantiate a second browser client');
});

test('5. Dev network diagnostics are gated to development and sanitize endpoints', () => {
  assert(netDiag.includes("process.env.NODE_ENV !== 'development'"), 'Network monitor must be disabled outside development');
  assert(netDiag.includes('sanitizeEndpoint'), 'Network monitor must strip query values and sensitive data');
});

console.log('================================================================');
console.log(`TOTAL: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('================================================================');
if (failed > 0) process.exit(1);
