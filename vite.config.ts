import { globSync } from 'node:fs';
import { posix, relative, resolve } from 'node:path';
import nunjucks from 'nunjucks';
import { defineConfig, normalizePath, type Plugin } from 'vite';

const projectDir = import.meta.dirname;
const sourceDir = resolve(projectDir, 'src');
const templateDir = resolve(projectDir, 'templates');

function renderTemplates(): Plugin {
  const loader = new nunjucks.FileSystemLoader(templateDir, { noCache: true });
  const templates = new nunjucks.Environment(loader);

  return {
    name: 'nunjucks-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { filename }) {
        const pagePath = normalizePath(relative(sourceDir, filename));

        return templates.renderString(html, {
          pagePath,
          pageUrl: (target: string) => posix.relative(posix.dirname(pagePath), target),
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

export default defineConfig({
  root: sourceDir,
  publicDir: resolve(projectDir, 'public'),
  base: './',
  appType: 'mpa',
  plugins: [renderTemplates()],
  input: globSync('**/*.html', { cwd: sourceDir }).sort().map((page) => resolve(sourceDir, page)),
  build: {
    outDir: resolve(projectDir, 'dist'),
    emptyOutDir: true,
  },
});
