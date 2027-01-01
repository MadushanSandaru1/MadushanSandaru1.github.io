(function () {
  const themeKey = 'portfolio-theme';
  const themeButton = document.querySelector('[data-theme-toggle]');
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

  function updateThemeButton() {
    const mode = document.documentElement.dataset.theme || (systemTheme.matches ? 'dark' : 'light');
    themeButton.dataset.mode = mode;
    themeButton.setAttribute('aria-label', `Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`);
  }

  if (themeButton) {
    updateThemeButton();
    themeButton.hidden = false;
    themeButton.addEventListener('click', () => {
      const mode = themeButton.dataset.mode === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = mode;
      try { localStorage.setItem(themeKey, mode); } catch {}
      updateThemeButton();
    });
    systemTheme.addEventListener('change', updateThemeButton);
  }

  const menu = document.querySelector('[data-mobile-menu]');
  function revealTopic(target) {
    for (let ancestor = target; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor.tagName === 'DETAILS') ancestor.open = true;
    }
  }

  function revealCurrentTopic() {
    revealTopic(document.getElementById(window.location.hash.slice(1)));
  }

  revealCurrentTopic();
  window.addEventListener('hashchange', revealCurrentTopic);
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (menu?.open && (!menu.contains(event.target) || link)) menu.open = false;
    if (!link || !link.getAttribute('href').startsWith('#') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    revealTopic(target);
    const focusTarget = target.matches('details') ? target.querySelector('summary') : target;
    if (!focusTarget.matches('summary') && !focusTarget.hasAttribute('tabindex')) focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({ preventScroll: true });
  });
  menu?.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });

  const navLinks = Array.from(document.querySelectorAll('[data-nav-section]'));
  if (navLinks.length) {
    const sections = Array.from(document.querySelectorAll('main section[id]'))
      .filter(({ id }) => navLinks.some((link) => link.dataset.navSection === id));
    let frame = 0;
    function syncNavigation() {
      frame = 0;
      let active;
      for (const section of sections) {
        if (section.getBoundingClientRect().top > window.innerHeight * 0.32) break;
        active = section.id;
      }
      if (window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight) {
        active = sections.at(-1)?.id;
      }
      navLinks.forEach((link) => {
        if (link.dataset.navSection === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(syncNavigation);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('toggle', schedule, true);
    syncNavigation();
  }

  function useImageFallback(image) {
    if (!image.dataset.imageFallback) return;
    const fallback = image.dataset.imageFallback;
    delete image.dataset.imageFallback;
    image.src = fallback;
  }

  document.querySelectorAll('[data-image-fallback]').forEach((image) => {
    image.addEventListener('error', () => useImageFallback(image), { once: true });
    if (image.complete && !image.naturalWidth) useImageFallback(image);
  });

  document.querySelectorAll('[data-gallery]').forEach((gallery) => {
    gallery.addEventListener('click', (event) => {
      const thumbnail = event.target.closest('[data-gallery-image]');
      if (!thumbnail || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const fullSize = gallery.querySelector('[data-gallery-full]');
      const preview = fullSize.querySelector('img');
      const caption = thumbnail.querySelector('img').alt;
      preview.src = thumbnail.href;
      preview.alt = caption;
      fullSize.href = thumbnail.href;
      gallery.querySelector('[data-gallery-caption]').textContent = caption;
      gallery.querySelector('[data-gallery-status]').textContent = thumbnail.getAttribute('aria-label');
      gallery.querySelector('[aria-current]')?.removeAttribute('aria-current');
      thumbnail.setAttribute('aria-current', 'true');
    });
  });

  window.PortfolioFilters?.init();
  const emailConfig = document.getElementById('emailjs-config');
  if (emailConfig) window.PortfolioContact?.init(JSON.parse(emailConfig.textContent));
})();
