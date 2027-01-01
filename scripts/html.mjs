const icons = {
  chat: '<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.4-.7L4 20.5l1.2-4.4A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M8.5 10h7m-7 3.5H13"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  'arrow-up-right': '<path d="M6 18 18 6M8 6h10v10"/>',
  'arrow-left': '<path d="M20 12H5m6 6-6-6 6-6"/>',
  'arrow-up': '<path d="M12 20V5m-6 6 6-6 6 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.7 19.7 0 0 1-8.6-3.1 19.2 19.2 0 0 1-6-6A19.7 19.7 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 1.9z"/>',
  github: '<path d="M15 22v-4a4 4 0 0 0-1-3c3 0 6-2 6-6a4.5 4.5 0 0 0-1.2-3.1A4.2 4.2 0 0 0 18.7 3s-1 0-3 1.2a10.3 10.3 0 0 0-5.4 0C8.3 3 7.3 3 7.3 3a4.2 4.2 0 0 0-.1 2.9A4.5 4.5 0 0 0 6 9c0 4 3 6 6 6a4 4 0 0 0-1 3v4"/><path d="M9 18c-4.5 2-5-2-7-2"/>',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><path d="M2 9h4v12H2z"/><circle cx="4" cy="4" r="2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3 6.7 6.7 0 0 0 21 12.8z"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
};

export function icon(name, className = '') {
  return `<svg${className ? ` class="${className}"` : ''} viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
}

export function esc(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
}

export function scriptJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function assetPath(src, root) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(src) ? src : root + src;
}

export function image(item, { root = '', className = '', eager = false, width, height } = {}) {
  if (!item?.src) return '';
  const dimensions = width && height ? ` width="${width}" height="${height}"` : '';
  return `<img${className ? ` class="${className}"` : ''} src="${esc(assetPath(item.src, root))}" alt="${esc(item.alt)}"${dimensions} loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''} decoding="async"${item.fallback ? ` data-image-fallback="${esc(assetPath(item.fallback, root))}"` : ''}>`;
}

export function tags(items) {
  const values = (items || []).filter(Boolean);
  return values.length ? `<ul class="tags">${values.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : '';
}

export function list(items) {
  return items?.length ? `<ul class="text-list">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : '';
}

export function paragraph(value, className = '') {
  return value ? `<p${className ? ` class="${className}"` : ''}>${esc(value)}</p>` : '';
}

export function metaLine(items) {
  return paragraph(items.filter(Boolean).join(' · '), 'meta-line');
}

export function externalLink(url, label, className = 'text-link', symbol = 'arrow-up-right') {
  if (!url) return '';
  return `<a class="${className}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon(symbol)}</a>`;
}

export function sectionHeading(id, title, copy = '') {
  return `<div class="section-heading">
  <h2 id="${id}">${esc(title)}</h2>
  ${paragraph(copy)}
</div>`;
}

export function disclosure(title, body, options = {}) {
  if (!body) return '';
  const { id, className = '' } = options;
  return `<details${id ? ` id="${id}"` : ''} class="disclosure${className ? ` ${className}` : ''}">
  <summary>${esc(title)} ${icon('plus')}</summary>
  <div class="disclosure-body">${body}</div>
</details>`;
}
