import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { POST as createChannel } from '../app/api/channels/route.ts';
import * as serverSupabaseModule from '../lib/supabase/server.ts';
import { canManageWorkspaceChannels } from '../lib/auth/permissions.ts';

const TENANT_ID = '00000000-0000-4000-a000-000000000001';
const OWNER_ID = '11111111-1111-4111-a111-111111111111';
const MEMBER_ID = '22222222-2222-4222-a222-222222222222';

function createMockSupabase(userId: string, membershipRole: string, insertError: any = null) {
  const profile = {
    id: userId,
    full_name: membershipRole === 'member' ? 'Workspace Member' : 'Workspace Owner',
    role: membershipRole === 'member' ? 'employee' : membershipRole,
    status: 'active',
    avatar_url: null,
  };
  let channelInsertCount = 0;
  let insertedChannel: any = null;

  return {
    get channelInsertCount() { return channelInsertCount; },
    auth: {
      getUser: async () => ({
        data: { user: { id: userId, email: 'test@example.com' } },
        error: null,
      }),
    },
    from(tableName: string) {
      const filters: Record<string, string> = {};
      const builder: any = {
        select: () => builder,
        eq: (column: string, value: string) => {
          filters[column] = value;
          return builder;
        },
        maybeSingle: async () => ({
          data: tableName === 'profiles' && filters.id === userId ? profile : null,
          error: null,
        }),
        insert: (row: any) => {
          if (tableName === 'channels') {
            channelInsertCount++;
            insertedChannel = {
              id: row.id,
              tenant_id: row.tenant_id,
              name: row.name,
              description: row.description,
              is_private: row.is_private,
              created_at: '2026-11-30T00:00:00.000Z',
            };
          }
          return builder;
        },
        single: async () => {
          if (tableName !== 'channels') return { data: null, error: null };
          return insertError
            ? { data: null, error: insertError }
            : { data: insertedChannel, error: null };
        },
        then: (resolve: (value: any) => unknown) => {
          if (tableName === 'memberships') {
            const memberships = filters.user_id === userId
              ? [{ id: 'membership-1', user_id: userId, community_id: TENANT_ID, role: membershipRole }]
              : [];
            return resolve({ data: memberships, error: null });
          }
          return resolve({ data: [], error: null });
        },
      };
      return builder;
    },
  };
}

async function main() {
  let passed = 0;
  let failed = 0;
  const run = async (name: string, fn: () => Promise<void> | void) => {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (error: any) {
      console.error(`[FAIL] ${name}: ${error.message}`);
      failed++;
    }
  };

  await run('Only workspace managers may manage channel creation', () => {
    for (const role of ['owner', 'admin', 'moderator', 'manager']) {
      assert.strictEqual(canManageWorkspaceChannels(role), true, role);
    }
    for (const role of ['member', 'employee', 'intern', '', null, undefined]) {
      assert.strictEqual(canManageWorkspaceChannels(role as any), false, String(role));
    }
  });

  const originalOverride = (serverSupabaseModule as any).__setClientFactoryOverride;
  try {
    await run('A regular workspace member receives 403 before channel insert', async () => {
      const mock = createMockSupabase(MEMBER_ID, 'member');
      serverSupabaseModule.__setClientFactoryOverride(() => mock as any);
      const request = new NextRequest('http://localhost/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_ID },
        body: JSON.stringify({ name: 'general', description: 'General discussion' }),
      });
      const response = await createChannel(request);
      const body = await response.json();
      assert.strictEqual(response.status, 403);
      assert.match(body.error, /owners, admins, or moderators/i);
      assert.strictEqual(mock.channelInsertCount, 0);
    });

    await run('A workspace owner can create a channel', async () => {
      const mock = createMockSupabase(OWNER_ID, 'owner');
      serverSupabaseModule.__setClientFactoryOverride(() => mock as any);
      const request = new NextRequest('http://localhost/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_ID },
        body: JSON.stringify({ name: 'General', description: 'Company-wide discussion' }),
      });
      const response = await createChannel(request);
      const body = await response.json();
      assert.strictEqual(response.status, 201);
      assert.strictEqual(body.data.name, 'general');
      assert.strictEqual(body.data.tenantId, TENANT_ID);
      assert.strictEqual(mock.channelInsertCount, 1);
    });

    await run('Database RLS denial is surfaced as 403, not 500', async () => {
      const mock = createMockSupabase(OWNER_ID, 'owner', {
        code: '42501',
        message: 'new row violates row-level security policy',
      });
      serverSupabaseModule.__setClientFactoryOverride(() => mock as any);
      const request = new NextRequest('http://localhost/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_ID },
        body: JSON.stringify({ name: 'engineering' }),
      });
      const response = await createChannel(request);
      assert.strictEqual(response.status, 403);
    });

    await run('Channel UI hides create controls for non-manager roles', () => {
      const chatSource = fs.readFileSync(path.resolve('src/components/ChannelChat.tsx'), 'utf8');
      const pageSource = fs.readFileSync(path.resolve('app/(dashboard)/channels/[channelId]/page.tsx'), 'utf8');
      assert(chatSource.includes('{canManageChannels && ('));
      assert(pageSource.includes('canManageWorkspaceChannels(activeCommunity?.userRole)'));
      assert(pageSource.includes('Only workspace owners, admins, or moderators can create channels.'));
    });
  } finally {
    serverSupabaseModule.__setClientFactoryOverride(null);
  }

  console.log('============================================================');
  console.log(`TOTAL: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('============================================================');
  if (failed > 0) process.exit(1);
}

void main();
