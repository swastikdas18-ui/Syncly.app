import http from 'http';
import { spawnSync } from 'child_process';

const BASE_URL = 'http://localhost:3000';

function fetchUrl(path: string, options: http.RequestOptions = {}): Promise<{ status: number; text: string; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const req = http.request(url, options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode || 0, text: body, headers: res.headers }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function runVerification() {
  console.log('=== SYNCLY PRODUCTION LIVE SMOKE & ENDPOINT VERIFICATION ===');
  let passed = 0;
  let failed = 0;

  async function check(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`[FAIL] ${name}: ${err.message}`);
      failed++;
    }
  }

  // 1. Landing Page
  await check('GET / returns 200 with Syncly branding', async () => {
    const res = await fetchUrl('/');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Syncly')) throw new Error('Missing Syncly brand');
    if (!res.text.includes('Unified Communication')) throw new Error('Missing H1 heading');
  });

  // 2. Privacy Policy
  await check('GET /privacy returns 200 with data isolation standard', async () => {
    const res = await fetchUrl('/privacy');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Privacy Policy')) throw new Error('Missing Privacy Policy');
    if (!res.text.includes('Multi-Tenant Isolation')) throw new Error('Missing Isolation text');
  });

  // 3. Terms of Service
  await check('GET /terms returns 200 with terms and conditions', async () => {
    const res = await fetchUrl('/terms');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Terms of Service')) throw new Error('Missing Terms of Service');
  });

  // 4. Contact Page & Real API Form Submission
  await check('GET /contact returns 200 with support desk form', async () => {
    const res = await fetchUrl('/contact');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Contact Support')) throw new Error('Missing Contact Support');
  });

  await check('POST /api/contact validates and accepts inquiry', async () => {
    const postData = JSON.stringify({
      name: 'Release Verification Agent',
      email: `release-verification-${Date.now()}@syncly.app`,
      subject: 'Final Launch Smoke Test',
      message: 'Verifying live contact routing pipeline.',
    });

    const res = await new Promise<{ status: number; text: string }>((resolve, reject) => {
      const req = http.request(new URL('/api/contact', BASE_URL), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
      }, (r) => {
        let body = '';
        r.on('data', chunk => body += chunk);
        r.on('end', () => resolve({ status: r.statusCode || 0, text: body }));
      });
      req.on('error', reject);
      req.write(postData);
      req.end();
    });

    if (res.status !== 201) throw new Error(`Expected 201 after database persistence, received ${res.status}: ${res.text}`);
    if (!res.text.includes('received')) throw new Error('Did not confirm receipt');
  });

  // 5. Auth Views
  await check('GET /login returns 200 with sign-in form', async () => {
    const res = await fetchUrl('/login');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Sign In')) throw new Error('Missing Sign In form');
  });

  await check('GET /register returns 200 with registration form', async () => {
    const res = await fetchUrl('/register');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Register') && !res.text.includes('Join')) throw new Error('Missing Registration form');
  });

  await check('GET /forgot-password returns 200 with recovery form', async () => {
    const res = await fetchUrl('/forgot-password');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
  });

  // 6. Protected-Route Redirection (Middleware)
  await check('GET /feed redirects unauthenticated requests to /login', async () => {
    const res = await fetchUrl('/feed');
    if (res.status !== 307 && res.status !== 308 && res.status !== 302) {
      throw new Error(`Expected redirect status (307/308/302), got ${res.status}`);
    }
    const location = res.headers['location'] || '';
    if (!location.includes('/login')) throw new Error(`Expected redirect to /login, got ${location}`);
  });

  await check('GET /channels/general redirects unauthenticated requests to /login', async () => {
    const res = await fetchUrl('/channels/general');
    if (res.status !== 307 && res.status !== 308 && res.status !== 302) {
      throw new Error(`Expected redirect status (307/308/302), got ${res.status}`);
    }
    const location = res.headers['location'] || '';
    if (!location.includes('/login')) throw new Error(`Expected redirect to /login, got ${location}`);
  });

  // 7. Robots and Sitemap
  await check('GET /robots.txt serves valid robots directives', async () => {
    const res = await fetchUrl('/robots.txt');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('Disallow: /api/')) throw new Error('Missing Disallow /api/');
    if (!res.text.includes('sitemap.xml')) throw new Error('Missing sitemap reference');
  });

  await check('GET /sitemap.xml serves valid sitemap XML', async () => {
    const res = await fetchUrl('/sitemap.xml');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.text.includes('syncly-app.vercel.app')) throw new Error('Missing canonical domain');
  });

  console.log('====================================================');
  console.log(`TOTAL CHECKS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('====================================================');

  // Also run Python Playwright regression suite if available
  console.log('\n>>> Running Python Playwright Browser Viewport Regression...');
  const pyResult = spawnSync('python', ['scripts/run_browser_regression_suite.py'], { encoding: 'utf-8' });
  console.log(pyResult.stdout);
  if (pyResult.status !== 0) {
    console.error(pyResult.stderr);
    process.exit(1);
  }

  if (failed > 0) process.exit(1);
}

runVerification();
