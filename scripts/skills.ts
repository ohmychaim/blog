import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import type { Skill, SkillCatalog } from '../src/lib/skills';

const markdown = new MarkdownIt({ html: false, linkify: false });

function fail(path: string, field: string, detail: string): never {
  throw new Error(`${path}: ${field}: ${detail}`);
}

function string(value: unknown, path: string, field: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, field, 'expected a non-empty string');
  return value.trim();
}

function strings(value: unknown, path: string, field: string): string[] {
  if (!Array.isArray(value)) fail(path, field, 'expected an array of strings');
  return value.map((item, index) => string(item, path, `${field}[${index}]`));
}

function skill(content: string, path: string, filename: string, repositoryUrl: string): Skill {
  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(content, { engines: { javascript: () => { throw new Error('JavaScript front matter is not supported'); } } });
  } catch (error) {
    throw new Error(`${path}: front matter: ${error instanceof Error ? error.message : 'invalid YAML'}`);
  }
  const data = parsed.data;
  const id = string(data.id, path, 'id');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || filename !== `${id}.md`) fail(path, 'id', 'must be a lowercase identifier matching the filename');
  const title = string(data.title, path, 'title');
  const category = data.category == null || (typeof data.category === 'string' && !data.category.trim())
    ? '未分类' : string(data.category, path, 'category');
  const tags = strings(data.tags, path, 'tags');
  const summary = string(data.summary, path, 'summary');
  const scenario = string(data.scenario, path, 'scenario');
  const input = string(data.input, path, 'input');
  const output = string(data.output, path, 'output');
  const example = string(data.example, path, 'example');
  const requirements = strings(data.requirements, path, 'requirements');
  const sourceUrl = string(data.sourceUrl, path, 'sourceUrl');
  if (sourceUrl !== `${repositoryUrl}/blob/main/skills/${id}/SKILL.md`) fail(path, 'sourceUrl', 'must point to this skill’s SKILL.md in the repository main branch');
  const notesHtml = sanitizeHtml(markdown.render(parsed.content), {
    allowedTags: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'em', 'strong', 's', 'hr', 'br'],
    allowedAttributes: { a: ['href', 'title'] }, allowedSchemes: ['http', 'https', 'mailto'], allowProtocolRelative: false,
  });
  const notesText = markdown.utils.unescapeAll(sanitizeHtml(notesHtml, { allowedTags: [], allowedAttributes: {}, textFilter: text => text + ' ' })).replace(/\s+/g, ' ').trim();
  const searchText = [id, title, category, ...tags, summary, scenario, input, output, example, ...requirements, notesText].join(' ').toLowerCase();
  return { id, title, category, tags, summary, scenario, input, output, example, requirements, sourceUrl, notesHtml, notesText, searchText };
}

export async function buildSkills(root = process.cwd()): Promise<SkillCatalog> {
  const metadataPath = join(root, 'content/skills.json');
  let metadata: unknown;
  try { metadata = JSON.parse(await readFile(metadataPath, 'utf8')); }
  catch (error) { throw new Error(`${metadataPath}: ${error instanceof Error ? error.message : 'cannot read JSON'}`); }
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) fail(metadataPath, 'metadata', 'expected an object');
  const data = metadata as Record<string, unknown>;
  const repositoryUrl = string(data.repositoryUrl, metadataPath, 'repositoryUrl');
  if (repositoryUrl !== 'https://github.com/ohmychaim/skills') fail(metadataPath, 'repositoryUrl', 'expected the skills repository HTTPS URL');
  const reviewedAt = string(data.reviewedAt, metadataPath, 'reviewedAt');
  const date = new Date(`${reviewedAt}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewedAt) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== reviewedAt) fail(metadataPath, 'reviewedAt', 'expected a valid YYYY-MM-DD date');
  const directory = join(root, 'content/skills');
  let filenames: string[];
  try { filenames = await readdir(directory); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') filenames = []; else throw error; }
  const skills: Skill[] = [];
  for (const filename of filenames.sort()) {
    if (filename === '.gitkeep') continue;
    const path = join(directory, filename);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(filename)) fail(path, 'filename', 'expected a lowercase identifier followed by .md');
    skills.push(skill(await readFile(path, 'utf8'), path, filename, repositoryUrl));
  }
  return { repositoryUrl, reviewedAt, skills };
}
