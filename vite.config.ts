import { globSync } from 'node:fs';
import { dirname, posix, relative, resolve } from 'node:path';
import nunjucks from 'nunjucks';
import { defineConfig, loadEnv, normalizePath, type Plugin } from 'vite';

const projectDir = import.meta.dirname;
const sourceDir = resolve(projectDir, 'src');
const pagesDir = resolve(sourceDir, 'pages');
const templateDir = resolve(sourceDir, 'templates');

function renderTemplates(yandexMapsKey?: string): Plugin {
  const loader = new nunjucks.FileSystemLoader(templateDir, { noCache: true });
  const templates = new nunjucks.Environment(loader);

  return {
    name: 'nunjucks-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { filename, server }) {
        const pagePath = normalizePath(relative(pagesDir, filename));

        return templates.renderString(html, {
          pagePath,
          yandexMapsKey,
          sourceUrl: (target: string) => {
            const file = resolve(sourceDir, target);

            return server
              ? encodeURI(posix.join('/@fs/', normalizePath(file)))
              : normalizePath(relative(dirname(filename), file));
          },
        });
      },
    },
    configureServer(server) {
      server.watcher.add(templateDir);
      server.watcher.on('all', (_event, filename) => {
        const templatePath = normalizePath(relative(templateDir, filename));

        if (!templatePath.startsWith('../') && templatePath.endsWith('.njk')) {
          server.ws.send({ type: 'full-reload' });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  root: pagesDir,
  publicDir: resolve(projectDir, 'public'),
  base: './',
  appType: 'mpa',
  plugins: [renderTemplates(loadEnv(mode, pagesDir, 'VITE_YANDEX_MAPS_KEY').VITE_YANDEX_MAPS_KEY)],
  input: globSync('*.html', { cwd: pagesDir }).sort().map((page) => resolve(pagesDir, page)),
  build: {
    outDir: resolve(projectDir, 'dist'),
    emptyOutDir: true,
  },
}));
