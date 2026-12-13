import { afterEach, describe, expect, it } from 'vitest';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCollection } from '../scripts/content';
import { fixture, note, repository } from './helpers';

let cleanups: (() => Promise<void>)[] = [];
afterEach(async () => { await Promise.all(cleanups.map(cleanup => cleanup())); cleanups = []; });
async function setup(repos = [repository()]) {
  const result = await fixture(repos); cleanups.push(result.cleanup); return result.root;
}

describe('collection content', () => {
  it('defaults absent personal fields and keeps original description', async () => {
    const root = await setup();
    const { projects } = await buildCollection(root);
    expect(projects[0]).toMatchObject({ category: null, status: null, tags: [], summary: '', reason: '', scenario: '', description: 'Original description', notesText: '' });
  });
  it('keeps uncategorized notes, de-duplicates tags and indexes visible decoded text', async () => {
    const root = await setup();
    await note(root, '1', '---\ntags: [Vue, Vue, 中文]\n---\n# Hello &amp; 世界\n\n[Example](https://example.com)');
    const { projects: [project] } = await buildCollection(root);
    expect(project.category).toBeNull();
    expect(project.tags).toEqual(['Vue', '中文']);
    expect(project.notesHtml).toContain('<h1>Hello &amp; 世界</h1>');
    expect(project.notesText).toContain('Hello & 世界');
    expect(project.searchText).toContain('example');
    expect(project.searchText).toContain('世界');
  });
  it('allows a category without a status and null optional values', async () => {
    const root = await setup();
    await note(root, '1', '---\ncategory: dev-tools\nstatus: null\nsummary: null\nreason: ""\nscenario: null\ntags: []\n---\n');
    const { projects: [project] } = await buildCollection(root);
    expect(project).toMatchObject({ category: 'dev-tools', status: null, summary: '', reason: '', scenario: '', tags: [] });
    expect(project.searchText).toContain('开发工具');
  });
  it.each([
    ['unknown category', '1', '---\ncategory: missing\n---', /1\.md: category/],
    ['invalid status', '1', '---\nstatus: invalid\n---', /1\.md: status/],
    ['invalid tags', '1', '---\ntags: [" "]\n---', /1\.md: tags\[0\]/],
    ['unknown field', '1', '---\ncatgory: dev-tools\n---', /1\.md: catgory/],
    ['orphan', '2', 'note', /2\.md: id/],
    ['invalid id', '01', 'note', /01\.md: filename/],
  ])('rejects %s with a path', async (_name, id, contents, error) => {
    const root = await setup(); await note(root, id, contents);
    await expect(buildCollection(root)).rejects.toThrow(error);
  });
  it('rejects duplicate repository and collection IDs', async () => {
    const root = await setup([repository(), repository()]);
    await expect(buildCollection(root)).rejects.toThrow(/github-stars\.json.*duplicate id/);
    await writeFile(join(root, 'data/github-stars.json'), JSON.stringify({ schemaVersion: 1, account: 'example-user', lastSuccessfulSyncAt: null, repositories: [] }));
    await writeFile(join(root, 'content/collections.json'), JSON.stringify([{ id: 'a', name: 'A', color: '#abcdef' }, { id: 'a', name: 'B', color: '#abcdef' }]));
    await expect(buildCollection(root)).rejects.toThrow(/collections\.json.*duplicate id/);
  });
  it.each(['---js', '---javascript', '---JavaScript', '\uFEFF---js'])('rejects executable front matter without evaluating %s', async opening => {
    const root = await setup();
    await note(root, '1', `${opening}\n(() => { throw new Error('executable front matter ran'); })()\n---\n# Note`);
    await expect(buildCollection(root)).rejects.toThrow(/1\.md: front matter: JavaScript front matter is not supported/);
  });
  it('renders safe markdown without executable HTML, attributes or links', async () => {
    const root = await setup();
    await note(root, '1', '# Safe\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[bad](javascript:alert(1)) [good](https://example.org)\n\n- list\n\n> quote\n\n```js\nconst x = 1\n```');
    const { projects: [project] } = await buildCollection(root);
    expect(project.notesHtml).not.toMatch(/<script|<img|href="javascript:/i);
    expect(project.notesHtml).toContain('href="https://example.org"');
    expect(project.notesHtml).toContain('<blockquote>');
    expect(project.notesHtml).toContain('<pre><code>');
    expect(project.searchText).toContain('safe');
  });
  it('rejects a category that would collide with the unfiled navigation', async () => {
    const root = await setup();
    await writeFile(join(root, 'content/collections.json'), JSON.stringify([{ id: 'unfiled', name: '分类', color: '#abcdef' }]));
    await expect(buildCollection(root)).rejects.toThrow(/collections\.json.*unfiled is reserved/);
  });
});
