import { buildCollection } from './content';
import { buildSkills } from './skills';
import { buildTrends } from './trends';

Promise.all([buildCollection(), buildSkills(), buildTrends()]).then(([data, skills, trends]) => {
  const categorized = data.projects.filter(project => project.category !== null).length;
  console.log(`Content valid: ${data.projects.length} repositories, ${data.collections.length} collections, ${categorized} categorized.`);
  console.log(`Skills valid: ${skills.skills.length} skills, reviewed ${skills.reviewedAt}.`);
  console.log(`Trends valid: ${trends.months.length} months, ${trends.months.reduce((total, month) => total + month.entries.length, 0)} observations, reviewed ${trends.reviewedAt}.`);
}).catch(error => {
  console.error(error instanceof Error ? error.message : 'Content validation failed');
  process.exitCode = 1;
});
