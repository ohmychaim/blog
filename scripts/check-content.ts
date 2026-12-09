import { buildCollection } from './content';
import { buildSkills } from './skills';
import { buildTrends } from './trends';
import { buildOpc } from './opc';

Promise.all([buildCollection(), buildSkills(), buildTrends(), buildOpc()]).then(([data, skills, trends, opc]) => {
  const categorized = data.projects.filter(project => project.category !== null).length;
  console.log(`Content valid: ${data.projects.length} repositories, ${data.collections.length} collections, ${categorized} categorized.`);
  console.log(`Skills valid: ${skills.skills.length} skills, reviewed ${skills.reviewedAt}.`);
  console.log(`Trends valid: ${trends.months.length} months, ${trends.months.reduce((total, month) => total + month.entries.length, 0)} observations, reviewed ${trends.reviewedAt}.`);
  console.log(`OPC valid: ${opc.people.length} people, ${opc.projects.length} projects, ${opc.events.length} events, collected ${opc.collectedAt}.`);
}).catch(error => {
  console.error(error instanceof Error ? error.message : 'Content validation failed');
  process.exitCode = 1;
});
