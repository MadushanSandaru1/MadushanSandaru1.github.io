import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { esc } from '../scripts/html.mjs';
import { projectPath } from '../scripts/projects.mjs';

const root = new URL('../', import.meta.url);
const file = (path) => new URL(path, root);
const read = (path) => readFileSync(file(path), 'utf8');
const data = Object.fromEntries(readdirSync(file('data/')).map((name) => [name, JSON.parse(read('data/' + name))]));
const { 'site-config.json': config, 'profile.json': profile, 'projects.json': projects } = data;
const homeUrl = new URL(config.site.canonicalUrl);
const home = read('index.html');
const archive = read('projects.html');
const pages = ['index.html', 'projects.html', ...projects.map(projectPath)];

test('all referenced local assets exist and browser scripts parse', () => {
  function inspect(value) {
    if (typeof value === 'string' && value.startsWith('assets/')) assert.ok(existsSync(file(value)), value);
    else if (value && typeof value === 'object') Object.values(value).forEach(inspect);
  }
  inspect(data);
  for (const name of readdirSync(file('js/'))) new vm.Script(read(`js/${name}`));

  for (const path of pages) {
    const html = read(path);
    for (const [, href] of html.matchAll(/\b(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)) {
      if (/^[a-z]+:/i.test(href)) continue;
      assert.ok(existsSync(new URL(href, file(path))), `${path} links to ${href}`);
    }
  }
});

test('generated pages, sitemap, robots.txt, and CSS stay synchronized', () => {
  execFileSync(process.execPath, ['scripts/build.mjs', '--check'], { cwd: root });
});

test('homepage ships identity, experience, selected work, articles, CV, and contact in the initial HTML', () => {
  assert.match(home, /<h1 id="hero-name">Madhushan <span class="hero-last">Sandaruwan/);
  assert.ok(home.includes(`href="${profile.resume.downloadUrl}" download`));
  assert.ok(home.includes(`href="mailto:${profile.email}"`));
  assert.ok(home.includes('id="professional-experience"'));
  assert.ok(home.includes(esc(data['professional-experience.json'][0].summary)));
  assert.ok(home.includes(esc(data['blog.json'][0].title)));
  assert.ok(home.includes(esc(data['education.json'][0].degree)));
  const featured = projects.filter(({ featured }) => featured);
  assert.equal((home.match(/class="project-card"/g) || []).length, featured.length);
  for (const project of featured) assert.ok(home.includes(`href="${projectPath(project)}"`));
  assert.ok(!home.includes('id="community-sessions"'), 'Disabled sessions should stay unpublished');
  assert.ok(!home.includes('<script defer src="https:'), 'Initial rendering should use local assets');
});

test('project archive exposes every project through a crawlable link and detail page', () => {
  for (const project of projects) {
    const detail = projectPath(project);
    assert.ok(archive.includes(`href="${detail}"`), detail);
    const html = read(detail);
    assert.ok(html.includes(esc(project.name)));
    assert.ok(html.includes(esc(project.description)));
    assert.ok(html.includes(esc(project.problemSolved)));
    for (const image of project.images) assert.ok(html.includes(`../${image.gallerySrc || image.src}`), image.src);
  }
});

test('every page has a unique canonical URL, metadata, schema, and sitemap entry', () => {
  const urls = [];
  const titles = new Set();
  for (const path of pages) {
    const html = read(path);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, path);
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(canonical, new URL(path === 'index.html' ? '' : path, homeUrl).href);
    assert.ok(html.includes(`property="og:url" content="${canonical}"`));
    assert.match(html, /name="description" content="[^"]+"/);
    const ogImage = html.match(/property="og:image" content="(https:[^"]+)"/)?.[1];
    assert.ok(ogImage?.startsWith(homeUrl.href) && existsSync(file(ogImage.slice(homeUrl.href.length))), path);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title && !titles.has(title), path);
    titles.add(title);
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(schema.url, canonical);
    if (path === 'index.html') {
      assert.equal(schema['@type'], 'ProfilePage');
      assert.equal(schema.mainEntity['@type'], 'Person');
      assert.equal(schema.mainEntity.name, profile.name);
      assert.ok(schema.mainEntity.sameAs.some((url) => url.startsWith('https://www.linkedin.com/')));
    } else if (path === 'projects.html') {
      assert.equal(schema.mainEntity.itemListElement.length, projects.length);
    } else {
      assert.equal(schema.breadcrumb.itemListElement.at(-1).item, canonical);
      assert.ok(schema.about.name);
    }
    urls.push(canonical);
  }
  assert.deepEqual(Array.from(read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g), ([, url]) => url), urls);
  assert.ok(read('robots.txt').includes(`Sitemap: ${new URL('sitemap.xml', homeUrl).href}`));
});

test('theme remains functional when browser storage throws', () => {
  const handlers = {};
  const html = { dataset: {} };
  const button = {
    dataset: {},
    hidden: true,
    setAttribute(key, value) { this[key] = value; },
    addEventListener(name, handler) { handlers[name] = handler; }
  };
  const document = {
    documentElement: html,
    querySelector: (selector) => selector === '[data-theme-toggle]' ? button : null,
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener() {}
  };
  const window = {
    location: { hash: '' },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    addEventListener() {}
  };
  const localStorage = { setItem() { throw new Error('blocked'); } };
  vm.runInNewContext(read('js/app.js'), { document, window, localStorage });
  assert.equal(button.hidden, false);
  assert.equal(button.dataset.mode, 'dark');
  handlers.click();
  assert.equal(html.dataset.theme, 'light');
  assert.equal(button['aria-label'], 'Switch to dark theme');
});

test('project filters expose all, featured, and category selections with accessible state', () => {
  function element(dataset) {
    return {
      dataset,
      hidden: false,
      attrs: {},
      setAttribute(key, value) { this.attrs[key] = value; },
      addEventListener(event, callback) { this[event] = callback; }
    };
  }
  const cards = projects.map((item) => element({ featured: String(Boolean(item.featured)), projectCategory: item.category }));
  const buttons = ['All', 'Featured', 'Integration'].map((filter) => element({ filter }));
  const filterBar = { hidden: true };
  const status = {};
  const context = {
    window: {},
    document: {
      querySelectorAll: (selector) => selector === '.filter-chip' ? buttons : cards,
      querySelector: (selector) => selector === '.filter-bar' ? filterBar : status
    }
  };
  vm.runInNewContext(read('js/filters.js'), context);
  context.window.PortfolioFilters.init();
  assert.equal(filterBar.hidden, false);
  assert.equal(cards.filter((card) => !card.hidden).length, 21);
  assert.equal(buttons[0].attrs['aria-pressed'], 'true');
  buttons[1].click();
  assert.equal(cards.filter((card) => !card.hidden).length, 3);
  assert.equal(buttons[0].attrs['aria-pressed'], 'false');
  buttons[2].click();
  assert.equal(cards.filter((card) => !card.hidden).length, 1);
  assert.match(status.textContent, /1 project/);
});

test('dialog traps focus and restores previous inert and focus state', () => {
  const handlers = {};
  const document = { body: { children: [], classList: { add() {}, remove() {} } }, addEventListener: (event, fn) => { handlers[event] = fn; } };
  const control = () => ({ isConnected: true, focus() { document.activeElement = this; }, getClientRects() { return [1]; } });
  const trigger = control(), first = control(), last = control();
  const background = { inert: false }, alreadyInert = { inert: true };
  const modal = { hidden: true, querySelector: () => first, querySelectorAll: () => [first, last] };
  document.body.children = [background, alreadyInert, modal];
  document.activeElement = trigger;
  const context = { window: {}, document };
  vm.runInNewContext(read('js/dialog.js'), context);
  context.window.PortfolioDialog.open(modal, last);
  assert.equal(background.inert, true);
  handlers.keydown({ key: 'Tab', preventDefault() {} });
  assert.equal(document.activeElement, first);
  handlers.keydown({ key: 'Tab', shiftKey: true, preventDefault() {} });
  assert.equal(document.activeElement, last);
  handlers.keydown({ key: 'Escape', preventDefault() {} });
  assert.equal(modal.hidden, true);
  assert.equal(background.inert, false);
  assert.equal(alreadyInert.inert, true);
  assert.equal(document.activeElement, trigger);
});
