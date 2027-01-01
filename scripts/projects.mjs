import { assetPath, esc, externalLink, icon, image, list, metaLine, paragraph, sectionHeading, tags } from './html.mjs';

export const archivePath = 'projects.html';

export function projectSlug({ slug, name }) {
  return slug ?? name.normalize('NFKD').toLowerCase()
    .replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export const projectPath = (project) => `projects/${projectSlug(project)}.html`;

export function projectCard(project, root = '') {
  const url = root + projectPath(project);
  const cover = project.images?.[0];
  return `<article class="project-card" data-project-category="${esc(project.category)}" data-featured="${Boolean(project.featured)}">
  ${cover ? `<div class="project-cover">${image(cover, { root })}</div>` : ''}
  <div class="project-copy">
    ${metaLine([project.category])}
    <h3>${esc(project.name)}</h3>
    ${paragraph(project.description)}
    ${paragraph(project.highlight, 'project-metric')}
    <a class="project-link text-link" href="${esc(url)}" aria-label="View project: ${esc(project.name)}">View project ${icon('arrow-up-right')}</a>
  </div>
</article>`;
}

export function selectedProjects(projects) {
  const featured = projects.filter(({ featured }) => featured);
  const selection = (featured.length ? featured : projects).slice(0, 3);
  return `<section id="projects" class="section work-section" aria-labelledby="work-title">
  <div class="container">
    <div class="section-head-row">
      ${sectionHeading('work-title', 'Selected projects', 'Enterprise systems for API access, messaging, and secure integration.')}
      <a class="button button-secondary" href="${archivePath}">All ${projects.length} projects ${icon('arrow-up-right')}</a>
    </div>
    <div class="project-grid">${selection.map((project) => projectCard(project)).join('\n')}</div>
  </div>
</section>`;
}

export function archivePage(projects) {
  const categories = [...new Set(projects.map(({ category }) => category).filter(Boolean))];
  const filters = ['All', ...(projects.some(({ featured }) => featured) ? ['Featured'] : []), ...categories];
  return `<div class="container inner-page">
  <a class="text-link back-link" href="index.html#projects">${icon('arrow-left')} Portfolio</a>
  <header class="page-intro">
    <h1>Projects</h1>
    <p>Enterprise integration platforms, developer tools, and full-stack applications.</p>
  </header>
  <div class="project-toolbar">
    <div class="filter-bar" role="group" aria-label="Filter projects" hidden>
      ${filters.map((filter, index) => `<button type="button" class="filter-chip" data-filter="${esc(filter)}" aria-pressed="${index === 0}" aria-controls="project-results">${esc(filter)}</button>`).join('\n')}
    </div>
    <p class="project-count" data-project-count role="status">${projects.length} projects</p>
  </div>
  <div class="project-grid archive-grid" id="project-results">
    ${projects.map((project) => projectCard(project)).join('\n')}
  </div>
</div>`;
}

function showcase(project, root) {
  const images = (project.images || []).filter((item) => item.src);
  if (!images.length) return '';
  const [cover] = images;
  const fullSize = (item) => assetPath(item.gallerySrc || item.src, root);
  return `<div class="case-gallery" data-gallery>
  <figure class="case-cover">
    <a href="${esc(fullSize(cover))}" data-gallery-full aria-label="Open full-size image">
      ${image({ ...cover, src: cover.gallerySrc || cover.src }, { root, eager: true, className: 'case-image' })}
    </a>
    <figcaption data-gallery-caption>${esc(cover.alt)}</figcaption>
  </figure>
  ${images.length > 1 ? `<div class="gallery-track" role="group" aria-label="Project screenshots">
    ${images.map((item, index) => `<a class="gallery-thumb" href="${esc(fullSize(item))}" data-gallery-image aria-label="Screenshot ${index + 1}: ${esc(item.alt)}"${index === 0 ? ' aria-current="true"' : ''}>${image(item, { root })}</a>`).join('\n')}
  </div><p class="sr-only" data-gallery-status role="status"></p>` : ''}
</div>`;
}

export function projectPage(project, projects, profile, showAbout) {
  const root = '../';
  const others = projects.filter((item) => item !== project);
  const related = [
    ...others.filter((item) => item.category === project.category),
    ...others.filter((item) => item.category !== project.category && item.featured),
    ...others.filter((item) => item.category !== project.category && !item.featured)
  ].slice(0, 3);
  const links = [
    externalLink(project.githubUrl, 'View source on GitHub', 'button button-secondary', 'github'),
    externalLink(project.demoUrl, 'Open live demo', 'button button-primary')
  ].filter(Boolean);
  return `<article class="container inner-page case-page">
  <nav class="breadcrumbs" aria-label="Breadcrumb">
    <ol>
      <li><a href="${root}index.html">Home</a></li>
      <li><a href="${root}${archivePath}">Projects</a></li>
      <li aria-current="page">${esc(project.name)}</li>
    </ol>
  </nav>
  <header class="case-intro">
    <div>
      ${metaLine([project.type, project.category])}
      <h1>${esc(project.name)}</h1>
      ${paragraph(project.description, 'case-lead')}
    </div>
    ${paragraph(project.highlight, 'case-impact')}
  </header>
  <div class="case-columns">
    <div class="case-main">
      ${showcase(project, root)}
      ${project.problemSolved ? `<section class="case-block" aria-labelledby="case-problem">
        <h2 id="case-problem">The challenge</h2>
        ${paragraph(project.problemSolved)}
      </section>` : ''}
      ${project.keyFeatures?.length ? `<section class="case-block" aria-labelledby="case-features">
        <h2 id="case-features">What was built</h2>
        ${list(project.keyFeatures)}
      </section>` : ''}
    </div>
    <aside class="case-sidebar" aria-label="Project information">
      ${project.techStack?.length ? `<h2>Technology stack</h2>${tags(project.techStack)}` : ''}
      ${links.length ? `<div class="case-actions">${links.join('\n')}</div>` : ''}
      <a class="text-link case-owner" href="${root}index.html${showAbout ? '#about' : ''}">About ${esc(profile.name)} ${icon('arrow-up-right')}</a>
    </aside>
  </div>
</article>
${related.length ? `<section class="section related-section" aria-labelledby="related-title">
  <div class="container">
    <div class="section-head-row">
      ${sectionHeading('related-title', 'More projects')}
      <a class="button button-secondary" href="${root}${archivePath}">Browse all projects ${icon('arrow')}</a>
    </div>
    <div class="project-grid">${related.map((item) => projectCard(item, root)).join('\n')}</div>
  </div>
</section>` : ''}`;
}
