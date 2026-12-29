import { globSync } from 'node:fs';
import { dirname, posix, relative, resolve } from 'node:path';
import nunjucks from 'nunjucks';
import { parse, serialize, type DefaultTreeAdapterTypes } from 'parse5';
import { defineConfig, loadEnv, normalizePath, type Connect, type Plugin } from 'vite';

const projectDir = import.meta.dirname;
const sourceDir = resolve(projectDir, 'src');
const pagesDir = resolve(sourceDir, 'pages');
const templateDir = resolve(sourceDir, 'templates');
const sponsorshipPage = 'sponsorship-and-charity.html';

function renderSponsorshipRoute(html: string, base: string, pathname?: string) {
  const document = parse(html);
  const site = new URL(base, 'https://site.invalid');
  const elements: DefaultTreeAdapterTypes.Element[] = [];

  function visit(node: DefaultTreeAdapterTypes.Node) {
    if ('attrs' in node) {
      elements.push(node);
      for (const attr of node.attrs) {
        if (!['href', 'src', 'poster', 'action'].includes(attr.name)) continue;
        if (!attr.value || /^(?:[/#?]|[a-z][a-z\d+.-]*:)/i.test(attr.value)) continue;
        const url = new URL(attr.value, site);
        attr.value = url.pathname + url.search + url.hash;
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(visit);
  }
  visit(document);

  const getAttribute = (element: DefaultTreeAdapterTypes.Element, name: string) =>
    element.attrs.find(attr => attr.name === name)?.value;
  const tabs = elements.filter(element => getAttribute(element, 'role') === 'tab');
  const selectedTab = pathname && tabs.find(tab => getAttribute(tab, 'href') === pathname);
  if (selectedTab) {
    for (const tab of tabs) {
      const selected = tab === selectedTab;
      tab.attrs = tab.attrs.filter(attr => !['aria-selected', 'tabindex'].includes(attr.name));
      tab.attrs.push({ name: 'aria-selected', value: String(selected) });
      if (!selected) tab.attrs.push({ name: 'tabindex', value: '-1' });
    }
    const panelId = getAttribute(selectedTab, 'aria-controls');
    for (const panel of elements.filter(element => getAttribute(element, 'role') === 'tabpanel')) {
      panel.attrs = panel.attrs.filter(attr => attr.name !== 'hidden');
      if (getAttribute(panel, 'id') !== panelId) panel.attrs.push({ name: 'hidden', value: '' });
    }
  }

  return serialize(document);
}

function renderTemplates(yandexMapsKey?: string): Plugin {
  const loader = new nunjucks.FileSystemLoader(templateDir, { noCache: true });
  const templates = new nunjucks.Environment(loader);
  const sponsorshipRoutes = () => templates.renderString(
    '{% from "sponsorship/projects.njk" import sponsorshipUrl, projects, projectUrl %}' +
    '{{ sponsorshipUrl }}{% for project in projects %}\n{{ projectUrl(project) }}{% endfor %}',
    {},
  ).trim().split('\n');
  let base = '/';
  let routes: string[] | undefined;

  function serveSponsorshipRoutes(rewrite: boolean): Connect.NextHandleFunction {
    return (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const url = new URL(req.url ?? '/', 'http://localhost');
      const pathname = url.pathname.replace(/\/?$/, '/');
      routes ??= sponsorshipRoutes().map(route => base + route);
      if (routes.includes(pathname)) {
        if (url.pathname !== pathname) {
          res.writeHead(308, { Location: pathname + url.search }).end();
          return;
        }
        if (rewrite) req.url = base + sponsorshipPage + url.search;
      }
      next();
    };
  }

  return {
    name: 'nunjucks-html',
    configResolved(config) {
      if (config.base.startsWith('/')) base = config.base;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, { filename, server, originalUrl }) {
        const pagePath = normalizePath(relative(pagesDir, filename));

        const rendered = templates.renderString(html, {
          pagePath,
          yandexMapsKey,
          sourceUrl: (target: string) => {
            const file = resolve(sourceDir, target);

            return server
              ? encodeURI(posix.join('/@fs/', normalizePath(file)))
              : normalizePath(relative(dirname(filename), file));
          },
        });
        if (!server || pagePath !== sponsorshipPage) return rendered;

        const pathname = originalUrl?.split('?')[0].replace(/\/?$/, '/');
        return renderSponsorshipRoute(rendered, base, pathname);
      },
    },
    configureServer(server) {
      server.middlewares.use(serveSponsorshipRoutes(true));
      server.watcher.add(templateDir);
      server.watcher.on('all', (_event, filename) => {
        const templatePath = normalizePath(relative(templateDir, filename));
        if (templatePath === 'sponsorship/projects.njk') routes = undefined;

        if (!templatePath.startsWith('../') && templatePath.endsWith('.njk')) {
          server.ws.send({ type: 'full-reload' });
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveSponsorshipRoutes(false));
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const asset = bundle[sponsorshipPage];
        if (asset?.type !== 'asset') return;

        const html = Buffer.from(asset.source).toString('utf8');
        asset.source = renderSponsorshipRoute(html, base);
        for (const route of sponsorshipRoutes()) {
          this.emitFile({
            type: 'asset',
            fileName: route + 'index.html',
            source: renderSponsorshipRoute(html, base, base + route),
          });
        }
      },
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
