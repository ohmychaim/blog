import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Octokit } from '@octokit/rest';
import type { Repository, Snapshot } from '../src/lib/model';
import { readSnapshot, validateRepository, validateSnapshot } from './content';

export interface SyncOptions {
  root?: string;
  account?: string;
  token?: string;
  pages?: (account: string) => AsyncIterable<unknown>;
  now?: () => Date;
}

class PageValidationError extends Error {}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path}: expected an object`);
  return value as Record<string, unknown>;
}

function fromApi(value: unknown, path: string): Repository {
  const entry = record(value, path);
  if (typeof entry.starred_at !== 'string') throw new Error(`${path}.starred_at: expected a timestamp`);
  const repo = record(entry.repo, `${path}.repo`);
  const owner = record(repo.owner, `${path}.repo.owner`);
  return validateRepository({ id: repo.id, owner: owner.login, name: repo.name, fullName: repo.full_name,
    htmlUrl: repo.html_url, description: repo.description, language: repo.language,
    stargazersCount: repo.stargazers_count, updatedAt: repo.updated_at, starredAt: entry.starred_at, starred: true }, path);
}

async function* githubPages(account: string, token?: string): AsyncIterable<unknown> {
  const octokit = new Octokit({ auth: token });
  for await (const response of octokit.paginate.iterator(octokit.rest.activity.listReposStarredByUser, {
    username: account, per_page: 100, headers: { accept: 'application/vnd.github.star+json' },
  })) yield response.data;
}

export async function syncStars(options: SyncOptions = {}): Promise<Snapshot> {
  const root = options.root ?? process.cwd();
  const old = await readSnapshot(root);
  const account = options.account ?? process.env.STARS_ACCOUNT ?? old.account;
  const token = options.token ?? (process.env.GH_TOKEN || process.env.GITHUB_TOKEN);
  if (old.account.toLowerCase() !== account.toLowerCase()) throw new Error(`data/github-stars.json: account ${old.account} does not match configured account ${account}`);
  const current = new Map<number, Repository>();
  let pageNumber = 0;
  try {
    for await (const page of (options.pages ?? ((name: string) => githubPages(name, token)))(account)) {
      pageNumber++;
      if (!Array.isArray(page)) throw new PageValidationError(`page ${pageNumber}: expected an array`);
      for (const [index, item] of page.entries()) {
        let repo: Repository;
        try { repo = fromApi(item, `page ${pageNumber}[${index}]`); }
        catch (error) { throw new PageValidationError(error instanceof Error ? error.message : `page ${pageNumber}[${index}]: invalid repository`); }
        current.set(repo.id, repo);
      }
    }
  } catch (error) {
    // Octokit errors may contain authorization headers; never print their messages or request objects.
    if (error instanceof PageValidationError) throw error;
    const status = (error as { status?: unknown } | null)?.status;
    throw new Error(`GitHub Stars request failed on page ${pageNumber + 1}${typeof status === 'number' ? ` (HTTP ${status})` : ''}`);
  }
  if (pageNumber === 0) throw new Error('GitHub Stars request returned no pages');
  const repositories = [...current.values()];
  for (const repo of old.repositories) if (!current.has(repo.id)) repositories.push({ ...repo, starred: false });
  const next = validateSnapshot({ schemaVersion: 1, account, lastSuccessfulSyncAt: (options.now ?? (() => new Date()))().toISOString(), repositories });
  const path = join(root, 'data/github-stars.json');
  const temporary = join(dirname(path), `.github-stars.${randomUUID()}.tmp`);
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, { flag: 'wx' });
    await rename(temporary, path);
  } finally { await rm(temporary, { force: true }); }
  return next;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  syncStars().then(snapshot => {
    console.log(`Synced ${snapshot.repositories.filter(repo => repo.starred).length} starred repositories for ${snapshot.account}; ${snapshot.repositories.length} retained in total.`);
  }).catch(error => {
    console.error(error instanceof Error ? error.message : 'Stars sync failed');
    process.exitCode = 1;
  });
}
