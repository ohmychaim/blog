import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Repository, Snapshot } from '../src/lib/model';

export const timestamp = '2026-01-01T00:00:00Z';
export function repository(id = 1): Repository {
  return { id, owner: 'owner', name: `repo${id}`, fullName: `owner/repo${id}`, htmlUrl: `https://github.com/owner/repo${id}`,
    description: 'Original description', language: 'TypeScript', stargazersCount: 10, updatedAt: timestamp, starredAt: timestamp, starred: true };
}
export function apiRepository(id = 1) {
  const repo = repository(id);
  return { starred_at: repo.starredAt, repo: { id, owner: { login: repo.owner }, name: repo.name, full_name: repo.fullName,
    html_url: repo.htmlUrl, description: repo.description, language: repo.language, stargazers_count: repo.stargazersCount, updated_at: repo.updatedAt } };
}
export async function fixture(repositories: Repository[] = [repository()]) {
  const root = await mkdtemp(join(tmpdir(), 'stars-test-'));
  await mkdir(join(root, 'data'), { recursive: true });
  await mkdir(join(root, 'content/repositories'), { recursive: true });
  const snapshot: Snapshot = { schemaVersion: 1, account: 'example-user', lastSuccessfulSyncAt: timestamp, repositories };
  await writeFile(join(root, 'data/github-stars.json'), JSON.stringify(snapshot));
  await writeFile(join(root, 'content/collections.json'), JSON.stringify([{ id: 'dev-tools', name: '开发工具', color: '#9aaf8c' }]));
  return { root, cleanup: () => rm(root, { recursive: true, force: true }) };
}
export async function note(root: string, id: string, contents: string) {
  await writeFile(join(root, 'content/repositories', `${id}.md`), contents);
}
export function pages(...items: unknown[]) {
  return async function* () { for (const item of items) yield item; };
}
