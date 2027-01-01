(function () {
  const trigger = document.querySelector('[data-ask-open]');
  const dialog = document.getElementById('portfolio-assistant');
  if (!trigger || !dialog || !window.PortfolioDialog) return;

  const scriptDirectory = new URL('.', document.currentScript.src);
  const { root, page } = dialog.dataset;
  const form = dialog.querySelector('form');
  const input = form.elements.question;
  const status = dialog.querySelector('[data-ask-status]');
  const log = dialog.querySelector('[role="log"]');
  const scroll = dialog.querySelector('.ask-scroll');
  const starters = dialog.querySelector('.ask-starters');
  const viewport = window.visualViewport;
  const projectOnPage = page === 'project' ? 'projects/' + location.pathname.split('/').pop() : undefined;
  let lastProject = projectOnPage;
  let pending = false;
  let ready;

  // Classic, local scripts also work when the portfolio is opened directly from disk.
  function load(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(name, scriptDirectory).href;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('Could not load ' + name)); };
      document.head.append(script);
    });
  }

  function prepare() {
    if (!ready) {
      ready = Promise.all([
        window.PortfolioKnowledge || load('ask-data.js'),
        window.PortfolioAnswer || load('ask-engine.js')
      ]).catch((error) => { ready = null; throw error; });
    }
    return ready;
  }

  function sourceHref(href) {
    if (href.startsWith('#')) return page === 'home' ? href : root + 'index.html' + href;
    if (/^(?:https?:\/\/|mailto:|tel:)/i.test(href)) return href;
    if (/^(?:assets\/|projects\/|(?:projects|index)\.html$)/.test(href)) return root + href;
    return null;
  }

  function message(text, user, sources = []) {
    const item = document.createElement('div');
    item.className = user ? 'ask-message ask-user' : 'ask-message ask-answer';
    const label = document.createElement('span');
    label.className = 'ask-author';
    label.textContent = user ? 'You' : 'Portfolio';
    const body = document.createElement('p');
    body.textContent = text;
    item.append(label, body);
    if (sources.length) {
      const links = document.createElement('ul');
      links.className = 'ask-sources';
      links.setAttribute('aria-label', 'Related links');
      const more = links.cloneNode(false);
      for (const [index, { label, href }] of sources.entries()) {
        const url = sourceHref(href);
        if (!url) continue;
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.textContent = label;
        if (/\.pdf$/i.test(href) && href.startsWith('assets/')) link.setAttribute('download', '');
        li.append(link);
        (index < 4 ? links : more).append(li);
      }
      item.append(links);
      if (more.children.length) {
        const details = document.createElement('details');
        details.className = 'ask-more';
        const summary = document.createElement('summary');
        summary.textContent = `${more.children.length} more ${more.children.length === 1 ? 'link' : 'links'}`;
        details.append(summary, more);
        item.append(details);
      }
    }
    log.append(item);
    // Keep the beginning of a long answer visible on a small screen.
    scroll.scrollTop = Math.min(scroll.scrollHeight, scroll.scrollTop + item.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 14);
  }

  async function submit(question) {
    if (pending || !question) return;
    pending = true;
    if (starters) starters.hidden = true;
    input.value = '';
    message(question, true);
    form.querySelector('button').disabled = true;
    status.textContent = 'Finding an answer…';
    try {
      await prepare();
      const reply = window.PortfolioAnswer(question, window.PortfolioKnowledge, lastProject);
      message(reply.text, false, reply.links);
      lastProject = reply.project || projectOnPage;
    } catch {
      message('The portfolio answers couldn’t load. Send the question again to retry.', false, [{ label: 'Portfolio', href: 'index.html' }]);
    } finally {
      pending = false;
      form.querySelector('button').disabled = false;
      status.textContent = '';
    }
  }

  function fitViewport() {
    if (!viewport || dialog.hidden) return;
    dialog.style.setProperty('--ask-height', viewport.height + 'px');
    dialog.style.setProperty('--ask-offset', viewport.offsetTop + 'px');
  }
  viewport?.addEventListener('resize', fitViewport);
  viewport?.addEventListener('scroll', fitViewport);
  trigger.addEventListener('click', () => {
    const initial = matchMedia('(pointer: coarse)').matches ? dialog.querySelector('h2') : input;
    window.PortfolioDialog.open(dialog, initial, trigger);
    fitViewport();
    prepare().catch(() => {}); // A failed preload is retried when the visitor asks.
  });
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-ask-close]')) window.PortfolioDialog.close();
    const starter = event.target.closest('[data-ask-question]');
    if (starter) {
      input.focus({ preventScroll: true });
      submit(starter.textContent.trim());
    }
    if (event.target.closest('a[href]') && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) window.PortfolioDialog.close();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    input.focus({ preventScroll: true });
    const question = input.value.trim();
    if (!question) {
      input.value = '';
      input.reportValidity();
      return;
    }
    submit(question);
  });
  trigger.hidden = false;
})();
