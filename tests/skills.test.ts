import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSkills } from '../scripts/skills';

const repositoryUrl = 'https://github.com/ohmychaim/skills';
const metadata = { repositoryUrl, reviewedAt: '2026-12-07' };
const frontmatter = `---
id: example
title: Example
category: Research
tags: [paper]
summary: Summary
scenario: Unique Scenario
input: Input
output: Output
example: Unique Example
requirements: [Access]
sourceUrl: ${repositoryUrl}/blob/main/skills/example/SKILL.md
---\n`;
let roots: string[] = [];
afterEach(async () => { await Promise.all(roots.map(root => rm(root, { recursive: true, force: true }))); roots = []; });
async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'skills-test-'));
  roots.push(root);
  await mkdir(join(root, 'content'));
  await writeFile(join(root, 'content/skills.json'), JSON.stringify(metadata));
  return root;
}
async function note(root: string, name: string, content: string) {
  await mkdir(join(root, 'content/skills'), { recursive: true });
  await writeFile(join(root, 'content/skills', name), content);
}

describe('skill catalog', () => {
  it('returns an empty catalog for a missing or empty directory', async () => {
    const root = await setup();
    expect((await buildSkills(root)).skills).toEqual([]);
    await mkdir(join(root, 'content/skills'));
    expect((await buildSkills(root)).skills).toEqual([]);
  });
  it.each(['', 'category: null\n', 'category: ""\n', 'category: "  "\n'])('groups skills without a category as uncategorized (%s)', async category => {
    const root = await setup();
    await note(root, 'example.md', frontmatter.replace('category: Research\n', category));
    const { skills: [skill] } = await buildSkills(root);
    expect(skill.category).toBe('未分类');
    expect(skill.searchText).toContain('未分类');
  });
  it.each([
    ['filename', 'Bad.md', frontmatter, /Bad\.md: filename/],
    ['mismatched id', 'other.md', frontmatter, /other\.md: id/],
    ['missing title', 'example.md', frontmatter.replace('title: Example\n', ''), /example\.md: title/],
    ['invalid category', 'example.md', frontmatter.replace('category: Research', 'category: 42'), /example\.md: category/],
    ['invalid tags', 'example.md', frontmatter.replace('tags: [paper]', 'tags: paper'), /example\.md: tags/],
    ['invalid requirements', 'example.md', frontmatter.replace('requirements: [Access]', 'requirements: [""]'), /example\.md: requirements\[0\]/],
    ['incorrect source', 'example.md', frontmatter.replace('/example/SKILL.md', '/other/SKILL.md'), /example\.md: sourceUrl/],
  ])('rejects %s with its path and field', async (_label, filename, content, error) => {
    const root = await setup();
    await note(root, filename, content);
    await expect(buildSkills(root)).rejects.toThrow(error);
  });
  it.each([
    [{ ...metadata, reviewedAt: '2026-02-30' }, /skills\.json: reviewedAt/],
    [{ ...metadata, repositoryUrl: 'https://github.com/other/skills' }, /skills\.json: repositoryUrl/],
  ])('rejects invalid metadata', async (invalid, error) => {
    const root = await setup();
    await writeFile(join(root, 'content/skills.json'), JSON.stringify(invalid));
    await expect(buildSkills(root)).rejects.toThrow(error);
  });
  it('renders safe notes and indexes scenario and example', async () => {
    const root = await setup();
    await note(root, 'example.md', `${frontmatter}\n# Useful notes\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1)) [good](https://example.org)`);
    const { skills: [skill] } = await buildSkills(root);
    expect(skill.notesHtml).not.toMatch(/<script|href="javascript:/i);
    expect(skill.notesHtml).toContain('href="https://example.org"');
    expect(skill.notesText).toContain('Useful notes');
    expect(skill.searchText).toContain('unique scenario');
    expect(skill.searchText).toContain('unique example');
  });
});
