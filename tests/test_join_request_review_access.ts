import assert from 'assert';
import fs from 'fs';
import path from 'path';

const read = (relative: string) => fs.readFileSync(path.resolve(relative), 'utf8');

const layout = read('app/(dashboard)/layout.tsx');
const header = read('components/navigation/Header.tsx');
const sidebar = read('components/navigation/Sidebar.tsx');
const modal = read('src/components/JoinRequestsModal.tsx');
const api = read('src/lib/api.ts');

const checks: Array<[string, () => void]> = [
  ['Dashboard resolves the active workspace from WorkspaceContext with AuthContext fallback', () => {
    assert(layout.includes('const activeWorkspace = activeCommunity || activeTenant;'));
    assert(layout.includes('const activeWorkspaceId = activeWorkspace?.id || null;'));
  }],
  ['Pending-request count loads for the currently selected workspace', () => {
    assert(layout.includes('api.getCommunityRequests(activeWorkspaceId)'));
    assert(layout.includes('[activeWorkspaceId, canReviewJoinRequests]'));
    assert(!layout.includes('if (!activeTenant?.id) return;'));
  }],
  ['Review action is restricted to owner/admin roles', () => {
    assert(layout.includes("resolvedRole === 'admin' || resolvedRole === 'owner'"));
  }],
  ['Header exposes Join Requests for owners/admins even when the count is zero', () => {
    assert(header.includes('canReviewJoinRequests && ('));
    assert(header.includes('>Requests</span>'));
  }],
  ['Sidebar exposes Join Requests for owners/admins even when the count is zero', () => {
    assert(sidebar.includes('canReviewJoinRequests && ('));
    assert(sidebar.includes("'Join Requests'"));
  }],
  ['Modal reports request-fetch errors instead of showing a false empty queue', () => {
    assert(modal.includes('Unable to Load Join Requests'));
    assert(modal.includes('onClick={loadRequests}'));
  }],
  ['API preserves HTTP errors instead of silently converting them to zero pending requests', () => {
    assert(api.includes('success: false'));
    assert(api.includes('statusCode: res.status'));
    assert(api.includes('json?.error'));
  }],
];

let passed = 0;
for (const [name, check] of checks) {
  check();
  console.log(`[PASS] ${name}`);
  passed++;
}
console.log(`TOTAL: ${checks.length} | PASSED: ${passed} | FAILED: 0`);
