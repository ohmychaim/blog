import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { requestedMonths, updateTrendSnapshot, type CollectedTrend } from './trend-sync';

async function collect(months: string[]): Promise<Record<string, CollectedTrend[]>> {
  const directory = await mkdtemp(join(tmpdir(), 'star-library-trends-'));
  const output = join(directory, 'observations.json');
  const script = String.raw`
import { writeFile } from 'node:fs/promises';
const task = await taskSpace('Monthly open-source trends update');
const page = (await task.pages())[0];
const results = {};
for (const month of ${JSON.stringify(months)}) {
  const [year, number] = month.split('-');
  await page.goto('https://trendshift.io/monthly/' + year + '/' + Number(number));
  await page.waitForFunction(() => document.body.innerText.includes('Gained this month') && document.querySelectorAll('svg.lucide-star').length >= 25);
  results[month] = await page.evaluate(() => [...document.querySelectorAll('a[href^="/repositories/"]')]
    .filter(a => /^[^/\s]+\/[^/\s]+$/.test(a.textContent.trim()))
    .map(a => {
      const row = a.parentElement.parentElement.parentElement;
      return { repository: a.textContent.trim(), sourceUrl: a.href, starsText: row.querySelector('svg.lucide-star')?.parentElement.textContent.trim() };
    }));
  if (results[month].length !== 25 || results[month].some(item => !item.starsText)) throw new Error(month + ': incomplete monthly page');
  console.log(month + ': collected ' + results[month].length + ' candidates');
}
await writeFile(${JSON.stringify(output)}, JSON.stringify(results));
console.log('Collection complete.');
await task.finish({ keep: [] });
`;
  try {
    const execution = promisify(execFile)('ego-browser', ['nodejs'], { timeout: 180_000, maxBuffer: 4 * 1024 * 1024 });
    execution.child.stdin!.end(script);
    const { stdout, stderr } = await execution;
    if (stdout) process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
    return JSON.parse(await readFile(output, 'utf8')) as Record<string, CollectedTrend[]>;
  } finally { await rm(directory, { recursive: true, force: true }); }
}

const now = new Date();
try {
  const months = requestedMonths(process.argv.slice(2), now);
  await updateTrendSnapshot(process.cwd(), months, collect, now);
  console.log(`Updated ${months.join(', ')}. Review content/trends.json, then run npm run check:content before publishing.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Trend collection failed');
  process.exitCode = 1;
}
