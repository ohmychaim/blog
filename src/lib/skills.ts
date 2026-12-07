export interface Skill {
  id: string;
  title: string;
  category: string;
  tags: string[];
  summary: string;
  scenario: string;
  input: string;
  output: string;
  example: string;
  requirements: string[];
  sourceUrl: string;
  notesHtml: string;
  notesText: string;
  searchText: string;
}

export interface SkillCatalog {
  repositoryUrl: string;
  reviewedAt: string;
  skills: Skill[];
}
