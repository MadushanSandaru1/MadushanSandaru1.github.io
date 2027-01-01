import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { esc } from '../scripts/html.mjs';
import { projectPath } from '../scripts/projects.mjs';
import { portfolioKnowledge } from '../scripts/ask.mjs';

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

test('every header pairs the MS mark with the profile name and resolves both tab icon formats', () => {
  for (const path of pages) {
    const html = read(path);
    const brand = html.match(/<a class="brand"[^>]*>([\s\S]*?)<\/a>/)?.[1] || '';
    const marks = Array.from(brand.matchAll(/<img class="brand-mark brand-mark-(light|dark)" src="([^"]+)"[^>]*\balt=""/g),
      ([, theme, src]) => [theme, new URL(src, file(path)).pathname]);
    assert.deepEqual(marks, [
      ['light', file('assets/images/brand/ms-logo-light.svg').pathname],
      ['dark', file('assets/images/brand/ms-logo-dark.svg').pathname]
    ], path);
    assert.ok(brand.includes(`<span class="brand-name">${esc(profile.name)}</span>`), path);
    const icons = Array.from(html.matchAll(/<link rel="icon"[^>]*href="([^"]+)"/g), ([, href]) => new URL(href, file(path)).pathname);
    assert.deepEqual(icons, [file('favicon.ico').pathname, file('assets/images/brand/ms-favicon.png').pathname], path);
  }
});

test('homepage ships identity, experience, selected work, articles, and the CV request in the initial HTML', () => {
  assert.match(home, /<h1 id="hero-name">Madhushan <span class="hero-last">Sandaruwan/);
  assert.match(home, /href="#request-cv">.*Request CV<\/a>/);
  assert.ok(home.includes('id="request-cv"'));
  assert.ok(home.includes('<span data-submit-label>Send message</span>'));
  assert.match(home, /<button type="reset"[^>]*>Clear<\/button>/);
  const { subject, message } = profile.cvRequest;
  assert.ok(home.includes(`data-cv-subject="${esc(subject)}" data-cv-message="${esc(message)}"`));
  assert.ok(home.includes(esc(`mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`)));
  assert.doesNotMatch(home, /Download CV|href="[^"]*(?:cv|resume|madhushan-sandaruwan)[^"]*\.pdf"/i);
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

test('requesting the CV prefills both fields without sending or replacing a general enquiry', () => {
  const { subject, message } = profile.cvRequest;
  const window = new EventTarget();
  window.location = { hash: '#contact' };
  const label = { textContent: 'Send message' };
  const button = { querySelector: () => label };
  const status = { dataset: {} };
  let focused;
  const field = (name) => ({ value: '', focus() { focused = name; } });
  const form = Object.assign(new EventTarget(), {
    dataset: { cvSubject: subject, cvMessage: message },
    elements: Object.fromEntries(['name', 'email', 'subject', 'message'].map((name) => [name, field(name)])),
    querySelector: (selector) => selector.startsWith('button') ? button : status
  });
  const document = Object.assign(new EventTarget(), { querySelector: () => form });
  vm.runInNewContext(read('js/contact.js'), { window, document });
  window.PortfolioContact.init({});
  const navigate = (hash) => {
    window.location.hash = hash;
    window.dispatchEvent(new Event('hashchange'));
  };
  const fields = form.elements;
  fields.name.value = 'Visitor';
  fields.subject.value = 'Speaking invitation';
  fields.message.value = 'Would you speak at our event?';
  navigate('#request-cv');
  assert.equal(focused, 'email');
  assert.equal(fields.name.value, 'Visitor');
  assert.equal(fields.subject.value, subject);
  assert.equal(fields.message.value, message);
  assert.equal(label.textContent, 'Send message');
  fields.message.value += ' We are hiring a backend engineer.';
  navigate('#contact');
  assert.equal(fields.subject.value, 'Speaking invitation');
  assert.equal(fields.message.value, 'Would you speak at our event?');
  assert.equal(label.textContent, 'Send message');
  navigate('#request-cv');
  assert.ok(fields.message.value.endsWith('We are hiring a backend engineer.'));

  form.dispatchEvent(new Event('reset'));
  for (const control of Object.values(fields)) control.value = ''; // Native reset after the event.
  assert.equal(focused, 'name');
  assert.equal(status.textContent, 'Form cleared.');
  navigate('#contact');
  assert.equal(fields.subject.value, 'Speaking invitation');
  assert.equal(fields.message.value, 'Would you speak at our event?');
  navigate('#request-cv');
  assert.equal(fields.subject.value, subject);
  assert.equal(fields.message.value, message);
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

const assistant = { window: {} };
vm.runInNewContext(read('js/ask-data.js'), assistant);
vm.runInNewContext(read('js/ask-engine.js'), assistant);
const knowledge = assistant.window.PortfolioKnowledge;
const ask = (question, context) => assistant.window.PortfolioAnswer(question, knowledge, context);
const hrefs = (answer) => Array.from(answer.links, (link) => link.href);

test('the assistant answers English and Singlish questions from the same published facts', () => {
  for (const question of ["What’s your e-mail address?", 'Email address eka mokakda?']) {
    const answer = ask(question);
    assert.equal(answer.text, profile.email);
    assert.deepEqual(hrefs(answer), ['mailto:' + profile.email, '#contact']);
  }
  for (const question of ['Where do you work?', 'Dan wada karanne koheda?']) {
    const answer = ask(question);
    const role = data['professional-experience.json'].find((item) => item.endDate === 'Present');
    assert.ok(answer.text.includes(role.jobTitle) && answer.text.includes(role.company));
    assert.ok(hrefs(answer).includes('#professional-experience'));
  }
  assert.ok(ask('University eka mokakda?').text.includes(data['education.json'][0].institute));
  assert.ok(ask('What programming languages do you know?').text.includes('JavaScript'));
  assert.ok(hrefs(ask('Java gana liyapu articles monawada?')).includes(data['blog.json'][0].link));
  assert.ok(ask('Do you have Python experience?').text.includes('Python'));
});

test('project answers match whole technologies and retain usable source links', () => {
  for (const [question, tech] of [
    ['Which projects use Apache Camel?', 'Apache Camel'], ['Apache Camel use karapu projects monawada?', 'Apache Camel'],
    ['Which projects use Java?', 'Java'], ['JavaScript use karala hadapu projects monawada?', 'JavaScript']
  ]) {
    const expected = projects.filter((p) => p.techStack.includes(tech)).map(projectPath);
    const answer = ask(question);
    assert.deepEqual(hrefs(answer).filter((path) => path.startsWith('projects/')), expected, question);
    assert.ok(answer.text.includes(tech));
  }
  const gateway = projects.find((p) => p.slug === 'api-gateway');
  const esb = projects.find((p) => p.slug === 'ntp-esb');
  assert.equal(ask('How many secure integrations have you built?').text, esb.highlight);
  const answer = ask('Tell me about the API Gateway');
  assert.equal(answer.text, gateway.description);
  assert.equal(answer.project, projectPath(gateway));
  assert.ok(ask('What is its tech stack?', answer.project).text.includes(gateway.techStack.join(', ')));
  assert.deepEqual(hrefs(ask('Which projects use Java and Rust?')), ['projects.html']);
  assert.match(ask('What was the budget of the API Gateway?').text, /couldn’t find/);
  assert.match(ask('Did NTP ESB use Rust?').text, /couldn’t find/);
  assert.deepEqual(hrefs(ask('Where can I see the source code for DigiMart?')),
    [projects.find((p) => p.slug === 'digimart').githubUrl, 'projects/digimart.html']);
});

test('unknown questions get a fallback and only published sections can supply evidence', () => {
  for (const question of ['What is your salary?', 'Does he work at Google?', 'Mars eke temperature eka mokakda?']) {
    assert.match(ask(question).text, /couldn’t find|hoyaganna bari/);
  }
  assert.ok(!knowledge.topics.communitySessions);
  assert.ok(!read('js/ask-data.js').includes('templateParams'));
  const hidden = portfolioKnowledge({ ...knowledge, profile, socialLinks: [], projects }, () => false);
  assert.deepEqual(hidden.projects, []);
  assert.deepEqual(hidden.topics, {});
  assert.deepEqual(hidden.roles, []);
  assert.equal(hidden.contact, undefined);
  assert.equal(hidden.cvRequest, undefined);
  const edited = { ...knowledge, contact: { email: 'edited@example.org' } };
  assert.equal(assistant.window.PortfolioAnswer('email eka?', edited).text, edited.contact.email);
  for (const path of pages) {
    const html = read(path);
    assert.equal((html.match(/\bdata-ask-open\b/g) || []).length, 1, path);
    assert.ok(html.indexOf('data-ask-open') > html.indexOf('</header>'), 'Floating launcher should sit outside the site header');
    assert.match(html, /aria-controls="portfolio-assistant" data-ask-open hidden/);
    assert.ok(!html.includes('src="js/ask-data.js"') && !html.includes('src="../js/ask-data.js"'));
  }
});

vm.runInNewContext(read('js/ask-rag.js'), assistant);
const rag = assistant.window.PortfolioRag;
const index = rag.buildIndex(knowledge);
const retrieve = (q, previous = [], project, expansion) => rag.retrieve(q, index, previous, project, expansion);

test('CV questions in English and Singlish lead to the editable request form', () => {
  for (const query of ['Can you email me your résumé?', 'CV eka download karanne kohomada?', 'How can I get a copy of your curriculum vitae?']) {
    const turn = retrieve(query);
    assert.equal(turn.quick.action, 'request-cv', query);
    assert.deepEqual(hrefs(turn.quick), ['#request-cv']);
    assert.match(turn.quick.text, /contact form/i);
    assert.deepEqual(hrefs(rag.fromSources(turn)), ['#request-cv']);
    assert.deepEqual(Array.from(turn.evidence, (record) => record.title), ['Request CV']);
  }
  assert.ok(retrieve('What is the highest degree on his CV?').evidence[0].text.includes(data['education.json'][0].degree));
});

test('social messages get a local reply and keep the current project for a follow-up', () => {
  const project = projects.find((p) => p.slug === 'api-gateway');
  const previous = rag.fromSources(retrieve('Tell me about the API Gateway')).ids;
  for (const [message, expected] of [
    ['Hi!', /Hi!/], ['HELLO there 👋', /Hi!/], ['good morning!', /Good morning!/],
    ['Ayubowan!', /Ayubowan!/], ['Hey! How are you?', /ready to help/], ['Kohomada?', /Hondin!/],
    ['hello, hi,thank you', /welcome/i], ['Thanks a lot for your help! 🙏', /welcome/i],
    ['Okay, thank you!', /welcome/i], ['Hari, thanks machan!', /sathutui/i],
    ['Bohoma sthuthi!', /sathutui/i], ['istuti', /sathutui/i], ['See you later!', /Bye!/]
  ]) {
    const turn = retrieve(message, previous);
    const response = rag.fromSources(turn);
    assert.equal(turn.quick.social, true, message);
    assert.match(response.text, expected, message);
    assert.equal(response.text, ask(message).text);
    assert.deepEqual(hrefs(response), []);
    assert.equal(turn.evidence.length, 0);
    assert.equal(turn.canRewrite, false);
    assert.deepEqual(response.ids, previous);
  }
  const thanks = rag.fromSources(retrieve('thank you!', previous));
  const followUp = rag.fromSources(retrieve('What is its tech stack?', thanks.ids));
  assert.ok(followUp.text.includes(project.techStack.join(', ')));
  assert.ok(hrefs(followUp).includes(projectPath(project)));
});

test('greetings and thanks around a real question preserve its answer and sources', () => {
  for (const [question, polite] of [
    ['What’s your email?', 'Hi, what’s your email?'],
    ['Email eka mokakda?', 'Ayubowan! Email eka mokakda? Bohoma sthuthi!'],
    ['Which projects use Apache Camel?', 'Thanks! Which projects use Apache Camel?'],
    ['Which projects use Java and Rust?', 'Hey there, which projects use Java and Rust? Thanks!'],
    ['CV eka download karanne kohomada?', 'Hello, CV eka download karanne kohomada?']
  ]) {
    assert.deepEqual(ask(polite), ask(question), polite);
    assert.deepEqual(rag.fromSources(retrieve(polite)), rag.fromSources(retrieve(question)), polite);
  }
  assert.equal(ask('Hi, what can you do?').help, true);
  for (const question of ['What is the Hello World project?', 'How are you using Java?', 'Kohomada API Gateway eka haduwe?']) {
    assert.ok(!retrieve(question).quick.social, question);
  }
});

test('retrieval supplies published passages for English, Singlish, comparisons and follow-ups', () => {
  const camel = projects.filter((p) => p.techStack.includes('Apache Camel')).map(projectPath);
  for (const q of ['How has he used Apache Camel?', 'Mage Apache Camel experience eka kohomada?']) {
    const turn = retrieve(q);
    for (const path of camel) assert.ok(turn.evidence.some((e) => e.links[0].href === path), q + ' ' + path);
    assert.ok(rag.prompt(turn).includes(q));
  }
  const compared = retrieve('Compare the NTP ESB and NTP Message Router');
  assert.deepEqual(Array.from(compared.evidence, (e) => e.links[0].href).sort(), [...camel].sort());
  const context = compared.evidence.map((e) => e.id);
  assert.deepEqual(Array.from(retrieve('What technologies do both use?', context).evidence, (e) => e.links[0].href).sort(), [...camel].sort());
  assert.equal(retrieve('What technology does this project use?', [], camel[0]).evidence[0].links[0].href, camel[0]);
  assert.match(retrieve('Dan wada karanne koheda?').evidence[0].text, /Senior Software Engineer at DirectFN/);
  assert.ok(rag.fromSources(retrieve('Dan wada karanne kawada idan da?')).text.includes(data['professional-experience.json'][0].startDate));
  assert.equal(retrieve('Can you tell me where he works these days?', context).evidence[0].title, retrieve('Dan wada karanne koheda?').evidence[0].title);
  assert.ok(retrieve('Where did he study?').evidence[0].text.includes(data['education.json'][0].institute));
  assert.ok(retrieve('What is his highest degree?').evidence[0].text.includes(data['education.json'][0].degree));
  assert.deepEqual(Array.from(retrieve('Can I get his phone number and email?').evidence, (r) => r.title).sort(), ['Email address', 'Phone number']);
  for (const q of ['What was the budget of NTP ESB?', 'What is his salary?', 'Does he work at Google?', 'Did NTP ESB use Rust?', 'Which projects use Java and Rust?']) {
    const turn = retrieve(q);
    assert.equal(turn.evidence.length, 0, q);
    assert.equal(turn.canRewrite, false, q);
  }
  assert.match(retrieve('Who employs him nowadays?').evidence[0].title, /DirectFN/);
  assert.match(retrieve('Where does he clock in?').evidence[0].title, /DirectFN/);
  assert.match(rag.fromSources(retrieve('Who puts him on the payroll?')).text, /DirectFN/);
  const vague = retrieve('What is his nine-to-five?');
  assert.equal(vague.canRewrite, true);
  const translated = retrieve(vague.question, [], undefined, 'current employer');
  assert.ok(translated.evidence[0].title.includes('DirectFN'));
  assert.ok(rag.prompt(translated).includes(vague.question));
  const unrelatedTopic = retrieve(vague.question, [], undefined, 'certifications');
  assert.ok(unrelatedTopic.evidence.length > 0);
  assert.equal(rag.fromSources(unrelatedTopic).links.length, 0);
});

test('model responses resolve only to the retrieved records and keep exact contact details and figures', () => {
  const t = retrieve('Email address eka mokakda?');
  const good = rag.resolve(t, JSON.stringify({answer: profile.email, sources: ['1']}));
  assert.equal(good.text, profile.email);
  assert.deepEqual(hrefs(good), ['mailto:' + profile.email, '#contact']);
  assert.equal(rag.resolve(t, 'broken JSON'), null);
  assert.equal(rag.resolve(t, JSON.stringify({answer: profile.email, sources: [88]})), null);
  assert.equal(rag.resolve(t, JSON.stringify({answer: 'Email hello@example.com', sources: [1]})), null);
  assert.equal(rag.resolve(t, JSON.stringify({answer: 'Visit https://example.com', sources: [1]})), null);
  const work = retrieve('Tell me about NTP ESB');
  assert.equal(rag.resolve(work, JSON.stringify({answer: 'The project delivered 999 secure integrations.', sources: [1]})), null);
  assert.equal(rag.resolve(t, '{"answer":"","sources":[]}'), null);
  assert.equal(rag.fromSources(t).text, profile.email);
  assert.equal(rag.resolve(retrieve('What is his salary?'), '{"answer":"","sources":[]}').links.length, 0);
  const compare = retrieve('Compare the NTP ESB and NTP Message Router.');
  const paraphrase = 'NTP ESB integrates third-party systems. NTP Message Router handles notification workflows.';
  assert.deepEqual(hrefs(rag.resolve(compare, JSON.stringify({answer: paraphrase}))).sort(), hrefs(rag.fromSources(compare)).sort());
  assert.deepEqual(hrefs(rag.resolve(compare, paraphrase + ' [1, 2]')).sort(), hrefs(rag.fromSources(compare)).sort());
  assert.equal(rag.resolve(compare, paraphrase + ' [9]'), null);
  assert.equal(rag.resolve(compare, paraphrase + '\nUsed records: [1][2].').text, paraphrase);
  assert.equal(rag.resolve(compare, JSON.stringify({answer: 'NTP ESB integrates third-party systems.', sources: [1]})), null);
  const list = retrieve('Which projects use JavaScript?');
  assert.deepEqual(Array.from(list.evidence[0].links, (l) => l.href), projects.filter((p) => p.techStack.includes('JavaScript')).map(projectPath));
  const count = retrieve('How many projects use Apache Camel?');
  assert.equal(count.evidence[0].members.length, 2);
  assert.equal(rag.resolve(count, '{"answer":"Only 1 project uses Apache Camel.","sources":[2]}'), null);
  assert.equal(rag.resolve(count, '{"answer":"2 projects list Apache Camel.","sources":[1]}').links.length, 2);
  assert.ok(!index.records.some((r) => r.kind === 'communitySessions'));
  const edit = rag.buildIndex({ ...knowledge, contact: { email: 'updated@example.org' } });
  assert.ok(rag.retrieve('What is his email?', edit).evidence[0].text.includes('updated@example.org'));
});
