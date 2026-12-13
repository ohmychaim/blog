import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { syncStars } from '../scripts/sync-stars';
import { buildCollection } from '../scripts/content';
import { apiRepository, fixture, note, pages, repository } from './helpers';

let cleanups: (() => Promise<void>)[] = [];
afterEach(async () => { vi.unstubAllGlobals(); await Promise.all(cleanups.map(cleanup => cleanup())); cleanups = []; });
async function setup() { const result = await fixture(); cleanups.push(result.cleanup); return result.root; }
const now = () => new Date('2026-02-01T00:00:00Z');
const snapshotPath = (root: string) => join(root, 'data/github-stars.json');

describe('star synchronization', () => {
  it('uses the snapshot account, follows pagination links and requests starred timestamps', async () => {
    const root = await setup();
    const requests: { url: string; accept: string | null }[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({ url, accept: new Headers(init?.headers).get('accept') });
      const secondPage = new URL(url).searchParams.get('page') === '2';
      const headers = new Headers({ 'content-type': 'application/json' });
      if (!secondPage) headers.set('link', '<https://api.github.com/users/example-user/starred?per_page=100&page=2>; rel="next"');
      return new Response(JSON.stringify([apiRepository(secondPage ? 2 : 1)]), { status: 200, headers });
    });
    const result = await syncStars({ root, token: '', now });
    expect(result.repositories.map(repo => repo.id)).toEqual([1, 2]);
    expect(requests).toHaveLength(2);
    expect(new URL(requests[0].url).pathname).toBe('/users/example-user/starred');
    expect(requests[0].accept).toContain('application/vnd.github.star+json');
  });
  it('merges all pages, deduplicates IDs and accepts empty optional fields', async () => {
    const root = await setup();
    const second = apiRepository(2); second.repo.description = ''; second.repo.language = '';
    const result = await syncStars({ root, pages: pages([apiRepository(1), second], [second, { ...apiRepository(3), repo: { ...apiRepository(3).repo, description: null, language: null } }]), now });
    expect(result.repositories.map(repo => repo.id)).toEqual([1, 2, 3]);
    expect(result.repositories[1]).toMatchObject({ description: '', language: '' });
    expect(result.repositories[2]).toMatchObject({ description: null, language: null });
    expect(result.lastSuccessfulSyncAt).toBe('2026-02-01T00:00:00.000Z');
  });
  it('retains personal bytes through rename, empty success, restar and repeated sync', async () => {
    const root = await setup();
    const contents = '---\ncategory: dev-tools\nstatus: using\ntags: [Vue]\n---\n\nMy notes.\n';
    await note(root, '1', contents);
    const personalPath = join(root, 'content/repositories/1.md');
    const before = await readFile(personalPath);
    const renamed = apiRepository();
    renamed.repo.owner.login = 'new-owner'; renamed.repo.name = 'renamed';
    renamed.repo.full_name = 'new-owner/renamed'; renamed.repo.html_url = 'https://github.com/new-owner/renamed';
    let result = await syncStars({ root, pages: pages([renamed]), now });
    expect(result.repositories).toHaveLength(1);
    expect(result.repositories[0]).toMatchObject({ id: 1, fullName: 'new-owner/renamed', starred: true });
    result = await syncStars({ root, pages: pages([]), now });
    expect(result.repositories[0]).toMatchObject({ fullName: 'new-owner/renamed', starred: false });
    expect((await buildCollection(root)).projects[0]).toMatchObject({ status: 'using', category: 'dev-tools', starred: false });
    result = await syncStars({ root, pages: pages([renamed]), now });
    expect(result.repositories[0].starred).toBe(true);
    result = await syncStars({ root, pages: pages([renamed]), now });
    expect(result.repositories).toHaveLength(1);
    expect(await readFile(personalPath)).toEqual(before);
  });
  it.each([403, 429, 500, 0])('preserves files on later page failure %s without leaking secrets', async status => {
    const root = await setup(); await note(root, '1', 'private bytes');
    const before = await readFile(snapshotPath(root));
    const personal = await readFile(join(root, 'content/repositories/1.md'));
    async function* failure() { yield [apiRepository(1)]; throw Object.assign(new Error('page 2 authorization: secret'), status ? { status } : {}); }
    await expect(syncStars({ root, pages: failure, now })).rejects.toThrow(status ? `page 2 (HTTP ${status})` : 'page 2');
    await expect(syncStars({ root, pages: failure, now })).rejects.not.toThrow('secret');
    expect(await readFile(snapshotPath(root))).toEqual(before);
    expect(await readFile(join(root, 'content/repositories/1.md'))).toEqual(personal);
  });
  it.each([
    ['non-array page', { bad: true }],
    ['missing repository', [{ starred_at: '2026-01-01T00:00:00Z' }]],
    ['missing required field', [{ ...apiRepository(), starred_at: null }]],
    ['bad ID', [{ ...apiRepository(), repo: { ...apiRepository().repo, id: 0 } }]],
  ])('rejects %s and retains the old snapshot', async (_name, bad) => {
    const root = await setup(); const before = await readFile(snapshotPath(root));
    await expect(syncStars({ root, pages: pages([apiRepository()], bad), now })).rejects.toThrow(/page 2/);
    expect(await readFile(snapshotPath(root))).toEqual(before);
  });
  it('rejects an account mismatch before making requests', async () => {
    const root = await setup(); const before = await readFile(snapshotPath(root));
    let called = false;
    async function* shouldNotRun() { called = true; yield []; }
    await expect(syncStars({ root, account: 'other', pages: shouldNotRun, now })).rejects.toThrow(/account.*does not match/);
    expect(called).toBe(false);
    expect(await readFile(snapshotPath(root))).toEqual(before);
  });
  it('rejects an invalid old snapshot before requesting pages', async () => {
    const duplicate = repository(); const result = await fixture([duplicate, duplicate]); cleanups.push(result.cleanup);
    await expect(syncStars({ root: result.root, pages: pages([]), now })).rejects.toThrow(/duplicate id/);
  });
});
