import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { buildCollection } from './scripts/content';
import { buildSkills } from './scripts/skills';
import { buildTrends } from './scripts/trends';
import { buildOpc } from './scripts/opc';

function collectionData(): Plugin {
  const loaders: Record<string, () => Promise<unknown>> = {
    'virtual:collection': buildCollection,
    'virtual:skills': buildSkills,
    'virtual:trends': buildTrends,
    'virtual:opc': buildOpc,
  };
  return {
    name: 'collection-data',
    resolveId(id) { if (Object.hasOwn(loaders, id)) return '\0' + id; },
    async load(id) {
      if (!id.startsWith('\0')) return;
      const name = id.slice(1);
      if (Object.hasOwn(loaders, name)) return 'export default ' + JSON.stringify(await loaders[name]!());
    },
    configureServer(server) {
      const roots = ['data', 'content'].map(dir => resolve(dir) + '/');
      server.watcher.add(roots);
      const reload = (file: string) => {
        if (!roots.some(root => resolve(file).startsWith(root))) return;
        for (const id of Object.keys(loaders)) {
          const module = server.moduleGraph.getModuleById('\0' + id);
          if (module) server.moduleGraph.invalidateModule(module);
        }
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload);
    },
  };
}
const prefix = (process.env.VITE_BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
export default defineConfig({
  base: prefix ? '/' + prefix + '/' : '/',
  plugins: [vue(), collectionData()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4174, strictPort: true },
});
