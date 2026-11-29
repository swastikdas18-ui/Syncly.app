import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(url, key);

async function check() {
  console.log('Testing Supabase project connection to:', url);
  const { data: tenants, error: tErr } = await supabase.from('tenants').select('id, name, slug').limit(5);
  if (tErr) {
    console.error('Database query error on tenants:', tErr);
    process.exit(1);
  }
  console.log('[SUCCESS] Database reachable! Tenants count:', tenants.length);
  console.log('Tenants:', tenants);

  const { data: users, error: uErr } = await supabase.auth.admin.listUsers();
  if (uErr) {
    console.error('Auth admin API error:', uErr);
    process.exit(1);
  }
  console.log('[SUCCESS] Supabase Auth reachable! Total users in project:', users.users.length);
  if (users.users.length > 0) {
    console.log('Sample user emails:', users.users.slice(0, 5).map(u => u.email));
  }

  const { data: buckets, error: bErr } = await supabase.storage.listBuckets();
  if (bErr) {
    console.error('Storage error:', bErr);
  } else {
    console.log('[SUCCESS] Storage reachable! Buckets:', buckets.map(b => b.name));
  }
}

check();
