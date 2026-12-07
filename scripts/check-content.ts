import { buildCollection } from './content';
import { buildSkills } from './skills';

Promise.all([buildCollection(), buildSkills()]).then(([data, skills]) => {
  const categorized = data.projects.filter(project => project.category !== null).length;
  console.log(`Content valid: ${data.projects.length} repositories, ${data.collections.length} collections, ${categorized} categorized.`);
  console.log(`Skills valid: ${skills.skills.length} skills, reviewed ${skills.reviewedAt}.`);
}).catch(error => {
  console.error(error instanceof Error ? error.message : 'Content validation failed');
  process.exitCode = 1;
});
