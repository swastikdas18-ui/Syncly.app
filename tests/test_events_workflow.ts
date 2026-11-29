import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import * as serverSupabaseModule from '../lib/supabase/server.ts';
import { GET as getEvents, POST as createEvent } from '../app/api/events/route.ts';

console.log('================================================================');
console.log('RUNNING SYNCLY EVENTS WORKFLOW & ORGANIZER CONSISTENCY SUITE');
console.log('================================================================');

let passed = 0;
let failed = 0;

async function test(desc: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`[PASS] ${desc}`);
    passed++;
  } catch (err: any) {
    console.error(`[FAIL] ${desc}`);
    console.error(`       Error: ${err.message}`);
    if (err.stack) console.error(err.stack);
    failed++;
  }
}

const TENANT_A = '00000000-0000-4000-a000-000000000001';
const TENANT_B = '00000000-0000-4000-a000-000000000002';

const ELENA_ID = '11111111-1111-4111-a111-111111111111';
const DB_PROFILES = [
  { id: ELENA_ID, full_name: 'Elena Rostova', role: 'admin', status: 'active', avatar_url: null },
];
const DB_MEMBERSHIPS = [
  { id: 'm1', user_id: ELENA_ID, community_id: TENANT_A, role: 'admin' },
];
const DB_EVENTS: any[] = [];

function createControlledSupabase(callerId: string | null) {
  const callerProfile = callerId ? DB_PROFILES.find((p) => p.id === callerId) || null : null;

  return {
    auth: {
      getUser: async () => ({
        data: { user: callerProfile ? { id: callerProfile.id, email: 'elena@test.com' } : null },
        error: callerProfile ? null : { message: 'Unauthenticated' },
      }),
      setSession: async () => ({}),
    },
    from: (tableName: string) => {
      let eqFilters: Record<string, any> = {};
      let insertPayload: any = null;

      const builder: any = {
        select: () => builder,
        eq: (col: string, val: any) => {
          eqFilters[col] = val;
          return builder;
        },
        order: () => builder,
        insert: (row: any) => {
          insertPayload = {
            id: `evt-${DB_EVENTS.length + 1}`,
            created_at: new Date().toISOString(),
            ...row,
          };
          DB_EVENTS.push(insertPayload);
          return builder;
        },
        single: async () => {
          if (tableName === 'events' && insertPayload) {
            return { data: insertPayload, error: null };
          }
          return { data: null, error: null };
        },
        maybeSingle: async () => {
          if (tableName === 'profiles') {
            const match = DB_PROFILES.find((p) => p.id === eqFilters['id']);
            return { data: match || null, error: null };
          }
          return { data: null, error: null };
        },
        then: (resolve: any) => {
          if (tableName === 'memberships') {
            let res = [...DB_MEMBERSHIPS];
            if (eqFilters['user_id']) res = res.filter((m) => m.user_id === eqFilters['user_id']);
            if (eqFilters['community_id']) res = res.filter((m) => m.community_id === eqFilters['community_id']);
            return resolve({ data: res, error: null });
          }
          if (tableName === 'events') {
            let res = [...DB_EVENTS];
            if (eqFilters['tenant_id']) res = res.filter((e) => e.tenant_id === eqFilters['tenant_id']);
            const enriched = res.map((e) => {
              const p = DB_PROFILES.find((pr) => pr.id === e.organizer_id);
              return {
                ...e,
                profiles: p ? { id: p.id, full_name: p.full_name, avatar_url: p.avatar_url, role: p.role } : null,
              };
            });
            return resolve({ data: enriched, error: null });
          }
          return resolve({ data: [], error: null });
        },
      };

      return builder;
    },
  };
}

async function runEventsSuite() {
  const originalCreateClient = (serverSupabaseModule as any).createClient;

  try {
    await test('1. Unauthenticated GET /api/events fails closed with 401', async () => {
      serverSupabaseModule.__setClientFactoryOverride(() => createControlledSupabase(null) as any);
      const req = new NextRequest('http://localhost/api/events');
      const res = await getEvents(req);
      assert.strictEqual(res.status, 401);
    });

    await test('2. Unauthenticated POST /api/events fails closed with 401', async () => {
      serverSupabaseModule.__setClientFactoryOverride(() => createControlledSupabase(null) as any);
      const req = new NextRequest('http://localhost/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Test', date: '2026-12-15' }),
      });
      const res = await createEvent(req);
      assert.strictEqual(res.status, 401);
    });

    await test('3. POST /api/events rejects missing title, invalid date format, and invalid category', async () => {
      serverSupabaseModule.__setClientFactoryOverride(() => createControlledSupabase(ELENA_ID) as any);

      const badTitle = await createEvent(new NextRequest('http://localhost/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_A },
        body: JSON.stringify({ title: '   ', date: '2026-12-15' }),
      }));
      assert.strictEqual(badTitle.status, 400);

      const badDate = await createEvent(new NextRequest('http://localhost/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_A },
        body: JSON.stringify({ title: 'Architecture Sync', date: 'Dec 15, 2026' }),
      }));
      assert.strictEqual(badDate.status, 400);

      const badCategory = await createEvent(new NextRequest('http://localhost/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_A },
        body: JSON.stringify({ title: 'Architecture Sync', date: '2026-12-15', category: 'invalid' }),
      }));
      assert.strictEqual(badCategory.status, 400);
    });

    await test('4. POST /api/events creates event with consistent organizerName, organizerRole, hostName, hostRole', async () => {
      serverSupabaseModule.__setClientFactoryOverride(() => createControlledSupabase(ELENA_ID) as any);
      const req = new NextRequest('http://localhost/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': TENANT_A },
        body: JSON.stringify({
          title: 'Q4 Engineering All-Hands',
          description: 'Quarterly roadmap and architecture review',
          date: '2026-12-15',
          time: '14:30',
          location: 'Main Stage',
          category: 'all-hands',
        }),
      });
      const res = await createEvent(req);
      assert.strictEqual(res.status, 201);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.tenantId, TENANT_A);
      assert.strictEqual(body.data.organizerName, 'Elena Rostova');
      assert.strictEqual(body.data.organizerRole, 'admin');
      assert.strictEqual(body.data.hostName, 'Elena Rostova');
      assert.strictEqual(body.data.hostRole, 'admin');
      assert.strictEqual(body.data.date, '2026-12-15');
      assert.strictEqual(body.data.time, '14:30');
    });

    await test('5. GET /api/events returns persisted event with matching organizer and host fields', async () => {
      serverSupabaseModule.__setClientFactoryOverride(() => createControlledSupabase(ELENA_ID) as any);
      const req = new NextRequest('http://localhost/api/events', {
        headers: { 'x-tenant-id': TENANT_A },
      });
      const res = await getEvents(req);
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.count, 1);
      const evt = body.data[0];
      assert.strictEqual(evt.title, 'Q4 Engineering All-Hands');
      assert.strictEqual(evt.organizerName, 'Elena Rostova');
      assert.strictEqual(evt.organizerRole, 'admin');
      assert.strictEqual(evt.hostName, 'Elena Rostova');
      assert.strictEqual(evt.hostRole, 'admin');
    });

    await test('6. Cross-tenant GET /api/events rejects non-member with 403', async () => {
      serverSupabaseModule.__setClientFactoryOverride(() => createControlledSupabase(ELENA_ID) as any);
      const req = new NextRequest('http://localhost/api/events', {
        headers: { 'x-tenant-id': TENANT_B },
      });
      const res = await getEvents(req);
      assert.strictEqual(res.status, 403);
    });

    await test('7. EventsView UI uses native date/time inputs and omits fake calendar sync / unpersisted RSVP', async () => {
      const uiSource = fs.readFileSync(path.resolve('src/components/EventsView.tsx'), 'utf8');
      assert(uiSource.includes('type="date"'), 'EventsView must use native type="date" input');
      assert(uiSource.includes('type="time"'), 'EventsView must use native type="time" input');
      assert(!uiSource.includes('Sync to Calendar'), 'Fake Sync to Calendar button must not exist');
      assert(!uiSource.includes('RSVP Confirmed'), 'Unpersisted RSVP Confirmed toggle must not exist');
    });
  } finally {
    serverSupabaseModule.__setClientFactoryOverride(null);
    void originalCreateClient;
  }

  console.log('================================================================');
  console.log(`TOTAL: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

runEventsSuite();
