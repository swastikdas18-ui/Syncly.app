import { execSync } from 'child_process';
import { readdirSync } from 'fs';
import { join } from 'path';

const testsDir = join(process.cwd(), 'tests');
const files = readdirSync(testsDir)
  .filter(f => f.startsWith('test_') && f.endsWith('.ts'))
  .sort();

console.log(`Discovered ${files.length} test files in tests/:`);
files.forEach(f => console.log(' - ' + f));
console.log('----------------------------------------------------');

let totalPassed = 0;
let totalFailed = 0;
const results = [];

for (const file of files) {
  const fullPath = join(testsDir, file);
  console.log(`\n>>> EXECUTING: ${file}`);
  try {
    const out = execSync(`npx dotenv-cli -e .env.local -- npx tsx "${fullPath}"`, {
      encoding: 'utf-8',
      stdio: 'pipe',
    });
    console.log(out);
    results.push({ file, status: 'PASSED' });
    totalPassed++;
  } catch (err) {
    console.error(`FAILED: ${file}`);
    console.error(err.stdout || err.stderr || err.message);
    results.push({ file, status: 'FAILED' });
    totalFailed++;
  }
}

console.log('\n====================================================');
console.log('ALL TYPESCRIPT INTEGRATION TESTS SUMMARY');
console.log('====================================================');
results.forEach(r => console.log(`${r.status === 'PASSED' ? '[PASS]' : '[FAIL]'} ${r.file}`));
console.log(`TOTAL SUITES: ${files.length} | PASSED: ${totalPassed} | FAILED: ${totalFailed}`);

if (totalFailed > 0) {
  process.exit(1);
}
