import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc } from './html.mjs';
import { homePage } from './home.mjs';
import { archivePage, archivePath, projectPage, projectPath, projectSlug } from './projects.mjs';
import { generatedMarker, metadataFor, page } from './site.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const data = Object.fromEntries(readdirSync(resolve(root, 'data'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => {
    const key = file.slice(0, -5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    return [key, JSON.parse(read(`data/${file}`))];
  }));

const { site, sections, emptyState } = data.siteConfig;
const home = new URL(`${site.canonicalUrl.replace(/\/+$/, '')}/`);
if (home.protocol !== 'https:' || home.search || home.hash) throw new Error('The canonical site URL must be an HTTPS directory URL.');

function visible(key) {
  if (sections?.[key] === false) return false;
  if (['hero', 'about', 'contact'].includes(key)) return true;
  if (key === 'projects') return data.projects.length > 0;
  return data[key]?.length > 0 || emptyState?.showEmptySections === true;
}

const outputs = new Map();
const urls = [];
function addPage(path, body, options = {}) {
  const canonical = new URL(path === 'index.html' ? '' : path, home).href;
  const metadata = metadataFor(data, home, canonical, options);
  const kind = options.project ? 'project' : options.archive ? 'archive' : 'home';
  const html = page({ body, metadata, data, visible, kind, root: options.project ? '../' : '' });
  outputs.set(path, html.replace(/[ \t]+$/gm, ''));
  urls.push(canonical);
}

addPage('index.html', homePage(data, visible));
if (visible('projects')) {
  const slugs = data.projects.map(projectSlug);
  if (slugs.some((slug) => typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) || new Set(slugs).size !== slugs.length) {
    throw new Error('Give each project a unique lowercase slug with letters, digits, and hyphens.');
  }
  addPage(archivePath, archivePage(data.projects), { archive: true });
  for (const project of data.projects) {
    addPage(projectPath(project), projectPage(project, data.projects, data.profile, visible('about')), { project });
  }
}

outputs.set('robots.txt', `User-agent: *
Allow: /
Sitemap: ${new URL('sitemap.xml', home).href}
`);
outputs.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${esc(url)}</loc></url>`).join('\n')}
</urlset>
`);
// The canonical SCSS uses CSS-compatible syntax and requires no Sass dependency.
outputs.set('css/main.css', read('scss/main.scss').replace(/^\/\/[^\n]*\n/, ''));

const check = process.argv.includes('--check');
let stale = false;
for (const [file, contents] of outputs) {
  const path = resolve(root, file);
  const exists = existsSync(path);
  if (exists && read(file) === contents) continue;
  if (check) {
    console.error(`${file} is missing or stale.`);
    stale = true;
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
}

// Clean up routes retired from the project data, limited to files owned by this build.
const detailPaths = existsSync(resolve(root, 'projects'))
  ? readdirSync(resolve(root, 'projects')).filter((file) => file.endsWith('.html')).map((file) => `projects/${file}`)
  : [];
for (const file of [archivePath, ...detailPaths]) {
  if (outputs.has(file) || !existsSync(resolve(root, file)) || !read(file).startsWith(`<!doctype html>\n${generatedMarker}`)) continue;
  if (check) {
    console.error(`${file} is no longer generated.`);
    stale = true;
  } else {
    unlinkSync(resolve(root, file));
  }
}

if (stale) process.exitCode = 1;
else console.log(check ? 'Generated files are current.' : `Built ${urls.length} pages, sitemap, robots.txt, and CSS.`);
