(function () {
  const trigger = document.querySelector('[data-ask-open]');
  const dialog = document.getElementById('portfolio-assistant');
  if (!trigger || !dialog || !window.PortfolioDialog) return;

  const scriptDirectory = new URL('.', document.currentScript.src);
  const { root, page } = dialog.dataset;
  const form = dialog.querySelector('form');
  const input = form.elements.question;
  const status = dialog.querySelector('[data-ask-status]');
  const state = dialog.querySelector('[data-ask-state]');
  const download = dialog.querySelector('[data-ask-download]');
  const sources = dialog.querySelector('[data-ask-sources]');
  const stop = dialog.querySelector('[data-ask-stop]');
  const log = dialog.querySelector('[role="log"]');
  const scroll = dialog.querySelector('.ask-scroll');
  const avatar = dialog.querySelector('.ask-portrait img');
  const starters = dialog.querySelector('.ask-starters');
  const viewport = window.visualViewport;
  const projectOnPage = page === 'project' ? 'projects/' + location.pathname.split('/').pop() : undefined;
  let previous = [];
  let pending;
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
        window.PortfolioAnswer || load('ask-engine.js'),
        window.PortfolioModel || load('ask-model.js')
      ]).then(() => window.PortfolioRag || load('ask-rag.js'))
        .then(() => window.PortfolioRag.buildIndex(window.PortfolioKnowledge))
        .catch((error) => { ready = null; throw error; });
    }
    return ready;
  }

  function sourceHref(href) {
    if (href.startsWith('#')) return page === 'home' ? href : root + 'index.html' + href;
    if (/^(?:https?:\/\/|mailto:|tel:)/i.test(href)) return href;
    if (/^(?:assets\/|projects\/|(?:projects|index)\.html$)/.test(href)) return root + href;
    return null;
  }

  function revealMessage(item) {
    // Show the start of a long bubble even when the download controls resize the thread.
    scroll.scrollTop += item.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
  }

  function message(text, user, sources = [], author = 'Portfolio') {
    const item = document.createElement('div');
    item.className = user ? 'ask-message ask-user' : 'ask-message ask-answer';
    if (!user && avatar) item.append(avatar.cloneNode(false));
    const label = document.createElement('span');
    label.className = 'ask-author';
    label.textContent = user ? 'You' : author;
    const bubble = document.createElement('div');
    bubble.className = 'ask-bubble';
    const body = document.createElement('p');
    body.textContent = text;
    bubble.append(body);
    item.append(label, bubble);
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
      bubble.append(links);
      if (more.children.length) {
        const details = document.createElement('details');
        details.className = 'ask-more';
        const summary = document.createElement('summary');
        summary.textContent = `${more.children.length} more ${more.children.length === 1 ? 'link' : 'links'}`;
        details.append(summary, more);
        bubble.append(details);
      }
    }
    log.append(item);
    revealMessage(item);
  }

  function showStatus(text) {
    status.textContent = text;
    state.hidden = !text;
  }

  function focusAfterChoice() {
    const target = matchMedia('(pointer: coarse)').matches ? scroll : input;
    target.focus({ preventScroll: true });
  }

  function chooseDownload(signal) {
    showStatus('On-device AI needs a one-time 397 MB model download. Your questions stay in this browser.');
    download.hidden = sources.hidden = false;
    stop.hidden = true;
    revealMessage(log.lastElementChild);
    download.focus({ preventScroll: true });
    return new Promise((resolve) => {
      function finish(allow) {
        download.onclick = sources.onclick = null;
        signal.removeEventListener('abort', cancel);
        download.hidden = sources.hidden = true;
        if (!dialog.hidden) focusAfterChoice();
        resolve(allow);
      }
      const cancel = () => finish(false);
      download.onclick = () => finish(true);
      sources.onclick = cancel;
      signal.addEventListener('abort', cancel, { once: true });
      if (signal.aborted) cancel();
    });
  }

  async function submit(question) {
    if (pending || !question) return;
    pending = new AbortController();
    const { signal } = pending;
    if (starters) starters.hidden = true;
    input.value = '';
    message(question, true);
    form.querySelector('button').disabled = true;
    showStatus('Reading your message…');
    stop.hidden = false;
    let turn;
    let note = '';
    function reply(answer, author) {
      signal.throwIfAborted();
      message(answer.text, false, answer.links, author);
      previous = answer.ids || [];
    }
    try {
      const index = await prepare();
      signal.throwIfAborted();
      const rag = window.PortfolioRag;
      const model = window.PortfolioModel;
      turn = rag.retrieve(question, index, previous, projectOnPage);
      if (turn.quick.social || turn.quick.help) {
        reply(turn.quick, 'Portfolio');
        return;
      }
      if (!turn.evidence.length && !turn.canRewrite) {
        reply(rag.noAnswer(turn), 'Portfolio');
        return;
      }
      if (!model.supported()) {
        note = location.protocol === 'file:' ? 'Open the hosted site or a localhost preview to use on-device AI.' : 'This browser can show portfolio sources. On-device AI is unavailable here.';
        reply(rag.fromSources(turn), 'Portfolio sources');
        return;
      }
      const cached = await model.cached();
      signal.throwIfAborted();
      const allowDownload = !cached && await chooseDownload(signal);
      signal.throwIfAborted();
      if (!cached && !allowDownload) {
        reply(rag.fromSources(turn), 'Portfolio sources');
        return;
      }
      stop.hidden = false;
      const options = { allowDownload, signal, onStatus: showStatus };
      if (turn.canRewrite) {
        const phrase = await model.rewrite(rag.searchPrompt(turn.question), options, rag.searchTopics);
        turn = rag.retrieve(turn.question, index, previous, projectOnPage, phrase);
        if (!turn.evidence.length) {
          reply(rag.noAnswer(turn), 'Portfolio');
          return;
        }
      }
      const raw = await model.generate(rag.prompt(turn), options, turn.prose);
      const answer = rag.resolve(turn, raw);
      reply(answer || rag.fromSources(turn), answer ? 'On-device AI' : 'Portfolio sources');
    } catch {
      if (signal.aborted) {
        note = 'Stopped. You can edit the question and try again.';
        if (!input.value) input.value = question;
      } else if (turn) {
        note = 'On-device AI couldn’t finish. Showing portfolio sources.';
        reply(window.PortfolioRag.fromSources(turn), 'Portfolio sources');
      } else {
        message('The portfolio sources couldn’t load. Send the question again to retry.', false, [{ label: 'Portfolio', href: 'index.html' }]);
      }
    } finally {
      pending = null;
      download.hidden = sources.hidden = stop.hidden = true;
      form.querySelector('button').disabled = false;
      showStatus(note);
    }
  }

  stop.addEventListener('click', () => {
    showStatus('Stopping…');
    pending?.abort();
  });
  new MutationObserver(() => {
    trigger.setAttribute('aria-expanded', String(!dialog.hidden));
    if (dialog.hidden) pending?.abort();
  })
    .observe(dialog, { attributes: true, attributeFilter: ['hidden'] });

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
      focusAfterChoice();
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
