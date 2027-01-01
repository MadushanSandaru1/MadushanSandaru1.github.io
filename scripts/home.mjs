import { disclosure, esc, externalLink, icon, image, list, metaLine, paragraph, scriptJson, sectionHeading, tags } from './html.mjs';
import { selectedProjects } from './projects.mjs';

export function socialLinks(links, platforms) {
  const symbols = { GitHub: 'github', LinkedIn: 'linkedin' };
  return links
    .filter(({ platform, url }) => url && platforms.includes(platform))
    .map(({ platform, url }) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">
      ${symbols[platform] ? icon(symbols[platform]) : ''}${esc(platform)}
    </a>`)
    .join('\n');
}

function hero(profile, links, hasProjects, hasContact) {
  const [firstName, ...otherNames] = profile.name.trim().split(/\s+/);
  const [role, specialty] = profile.title.split(' | ', 2);
  const portrait = profile.profileImage;
  const profiles = socialLinks(links, ['LinkedIn', 'GitHub']);
  const period = '<span class="name-period" aria-hidden="true">.</span>';
  const lastName = otherNames.length ? ` <span class="hero-last">${esc(otherNames.join(' '))}${period}</span>` : period;
  return `<section class="hero" id="hero" aria-labelledby="hero-name">
  <div class="container hero-layout">
    <div class="hero-copy">
      <p class="eyebrow hero-role">${esc(role)}</p>
      <h1 id="hero-name">${esc(firstName)}${lastName}</h1>
      ${paragraph(specialty, 'hero-specialty')}
      ${paragraph(profile.tagline, 'hero-tagline')}
      <div class="hero-actions">
        ${hasProjects ? `<a class="button button-primary" href="#projects">Explore my work ${icon('arrow')}</a>` : ''}
        ${!hasProjects && hasContact ? `<a class="button button-primary" href="#contact">Get in touch ${icon('arrow')}</a>` : ''}
        ${hasContact && profile.cvRequest ? `<a class="button button-secondary" href="#request-cv">${icon('mail')} Request CV</a>` : ''}
      </div>
      ${profiles ? `<div class="social-links hero-social">${profiles}</div>` : ''}
    </div>
    ${portrait?.src ? `<figure class="hero-figure">
      <div class="portrait-frame">${image(portrait, { className: 'profile-image', eager: true, width: 800, height: 1000 })}</div>
      ${profile.location ? `<figcaption>${icon('pin')} Based in ${esc(profile.location)}</figcaption>` : ''}
    </figure>` : ''}
  </div>
  ${profile.stats?.length ? `<dl class="container impact-strip" aria-label="Career highlights">
    ${profile.stats.map((stat) => {
      if (stat.value === 'autoExperienceYears') {
        const year = profile.experienceStartDate?.match(/\d{4}$/)?.[0];
        return year ? `<div><dt>Engineering since</dt><dd>${year}</dd></div>` : '';
      }
      return `<div><dt>${esc(stat.label)}</dt><dd>${esc(stat.value)}${stat.label === 'Secure integrations built' ? '<span>+</span>' : ''}</dd></div>`;
    }).join('\n')}
  </dl>` : ''}
</section>`;
}

function experience(items) {
  const timeline = items.map((item) => {
    const detail = [
      item.responsibilities?.length ? `<h4>Responsibilities</h4>${list(item.responsibilities)}` : '',
      item.achievements?.length ? `<h4>Key achievements</h4>${list(item.achievements)}` : ''
    ].join('');
    return `<li class="timeline-entry">
      <article>
        <div class="experience-header">
          <div><h3>${esc(item.jobTitle)}</h3>${paragraph(item.company, 'company')}</div>
          <p class="experience-date">${esc([item.startDate, item.endDate || 'Present'].filter(Boolean).join(' – '))}</p>
        </div>
        ${metaLine([item.location, item.employmentType])}
        ${paragraph(item.summary)}
        ${tags(item.technologies)}
        ${disclosure('Responsibilities and achievements', detail, { className: 'experience-disclosure' })}
      </article>
    </li>`;
  }).join('\n');
  return `<section id="professional-experience" class="section experience-section" aria-labelledby="experience-title">
  <div class="container section-aside">
    ${sectionHeading('experience-title', 'Experience', 'Backend engineering and enterprise integration for production fintech systems.')}
    <ol class="timeline">${timeline}</ol>
  </div>
</section>`;
}

function about(profile) {
  return `<section id="about" class="section about-section" aria-labelledby="about-title">
  <div class="container about-layout">
    ${sectionHeading('about-title', 'About me')}
    <div class="about-story">
      ${paragraph(profile.shortSummary, 'about-lead')}
      ${paragraph(profile.about)}
    </div>
    ${profile.focusAreas?.length ? `<div class="focus-grid">
      ${profile.focusAreas.map(({ title, description }) => `<article class="focus-item"><h3>${esc(title)}</h3>${paragraph(description)}</article>`).join('\n')}
    </div>` : ''}
  </div>
</section>`;
}

function skillCards(items) {
  return items.map((group) => `<article class="skill-group"><h3>${esc(group.category)}</h3>${tags(group.skills)}</article>`).join('\n');
}

function skills(items) {
  return `<section id="technical-skills" class="section skills-section" aria-labelledby="skills-title">
  <div class="container">
    ${sectionHeading('skills-title', 'Technical skills')}
    <div class="skill-grid">${skillCards(items.slice(0, 4))}</div>
    ${items.length > 4 ? disclosure('More technical skills', `<div class="skill-grid">${skillCards(items.slice(4))}</div>`, { className: 'more-skills' }) : ''}
  </div>
</section>`;
}

function writing(items, links) {
  const medium = links.find(({ platform }) => platform === 'Medium');
  return `<section id="blog" class="section writing-section" aria-labelledby="writing-title">
  <div class="container">
    <div class="section-head-row">
      ${sectionHeading('writing-title', 'Writing', 'Practical notes on APIs, Java, and software architecture.')}
      ${medium ? externalLink(medium.url, 'Read on Medium', 'button button-secondary') : ''}
    </div>
    <div class="writing-grid">${items.map((item) => `<article class="writing-card">
      ${image(item.coverImage, { className: 'writing-cover' })}
      <div>
        ${metaLine([item.date, item.tags?.[0]])}
        <h3>${item.link ? `<a href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">${esc(item.title)} ${icon('arrow-up-right')}</a>` : esc(item.title)}</h3>
        ${paragraph(item.description)}
      </div>
    </article>`).join('\n')}</div>
  </div>
</section>`;
}

function quoteCard(item) {
  const message = item.message || '';
  const firstSentence = message.match(/^.{60,240}?[.!?](?=\s|$)/)?.[0];
  const excerpt = firstSentence || (message.length > 190 ? message.slice(0, message.lastIndexOf(' ', 190)) + '…' : message);
  const hasMore = excerpt !== message;
  return `<article class="quote-card">
  <div class="quote-author">
    ${image(item.image, { className: 'avatar', width: 48, height: 48 })}
    <div>
      <h3>${item.profileUrl ? externalLink(item.profileUrl, item.personName) : esc(item.personName)}</h3>
      ${metaLine([item.role, item.organization])}
    </div>
  </div>
  <blockquote class="quote-preview">${paragraph(excerpt)}</blockquote>
  ${hasMore ? disclosure('Read full recommendation', `<blockquote>${paragraph(message)}</blockquote>`, { className: 'quote-detail' }) : ''}
</article>`;
}

function testimonials(items) {
  return `<section id="testimonials" class="section recommendations-section" aria-labelledby="testimonials-title">
  <div class="container">
    ${sectionHeading('testimonials-title', 'Recommendations')}
    <div class="quote-grid">${items.slice(0, 3).map(quoteCard).join('\n')}</div>
    ${items.length > 3 ? disclosure('More recommendations', `<div class="quote-grid">${items.slice(3).map(quoteCard).join('\n')}</div>`, { className: 'more-quotes' }) : ''}
  </div>
</section>`;
}

function credentialLinks(item, fallbackLinks) {
  const links = Array.isArray(item.credentials) ? item.credentials.filter(({ url }) => url) : [];
  return (links.length ? links.map(({ url, label }) => [url, label || 'View credential']) : fallbackLinks)
    .map(([url, label]) => externalLink(url, label)).join('\n');
}

function records(items, renderItem) {
  if (!items.length) return '<p>No entries yet.</p>';
  return `<div class="background-records">${items.map(renderItem).join('\n')}</div>`;
}

function record(title, metadata, content, actions = '') {
  return `<article class="background-record">
  ${metaLine(metadata)}
  <h3>${esc(title)}</h3>
  ${content}
  ${actions ? `<div class="record-links">${actions}</div>` : ''}
</article>`;
}

function background(data, visible) {
  const groups = [
    ['education', 'education', 'Education', (items) => records(items, (item) => record(item.degree, [item.period, item.location],
      paragraph(item.institute, 'company') + paragraph(item.grade) + paragraph(item.description) + tags(item.coursework)))],
    ['certificateCourses', 'certificate-courses', 'Courses and certifications', (items) => records(items, (item) => record(item.name, [item.issuer, item.completedDate],
      tags(item.skillsCovered), credentialLinks(item, [[item.credentialUrl, 'View credential']])) )],
    ['publications', 'publications', 'Publications', (items) => records(items, (item) => record(item.title, [item.date, item.publisher],
      paragraph(item.description) + paragraph(item.authors?.join(', ')) + tags(item.tags), externalLink(item.link, 'Read publication'))) ],
    ['volunteerExperience', 'volunteer-experience', 'Volunteering', (items) => records(items, (item) => record(item.role, [item.period],
      paragraph(item.organization, 'company') + paragraph(item.description) + paragraph(item.membershipId ? `Membership ID ${item.membershipId}` : '') +
      disclosure('Responsibilities and impact', list(item.responsibilities) + paragraph(item.impact)),
      credentialLinks(item, [[item.credentialUrl, 'View credential'], [item.serviceLetterUrl, 'View service letter']]) +
      (item.links || []).map((link) => externalLink(link, 'Related link')).join('\n'))) ],
    ['communitySessions', 'community-sessions', 'Community sessions', (items) => records(items, (item) => record(item.title, [item.date, item.mode, item.audience],
      image(item.image, { className: 'session-image' }) + paragraph(item.description) + tags([item.topic, item.organizedBy]),
      externalLink(item.slidesUrl, 'Slides') + externalLink(item.recordingUrl, 'Recording'))) ],
    ['awardsCompetitions', 'awards-competitions', 'Awards and competitions', (items) => records(items, (item) => record(item.name, [item.date, item.organizer],
      paragraph(item.result, 'company') + paragraph(item.description) + tags([item.teamName, item.relatedProject]),
      credentialLinks(item, [[item.credentialUrl, 'View credential'], [item.certificateUrl, 'View certificate'], [item.link, 'More information']]))) ],
    ['personalSkills', 'personal-skills', 'Personal skills', (items) => `<div class="skill-grid">${skillCards(items)}</div>`],
    ['languages', 'languages', 'Languages', (items) => records(items, (item) => record(item.language, [item.proficiency], paragraph(item.description)))],
    ['interests', 'interests', 'Interests', tags]
  ];
  const items = groups.filter(([key]) => visible(key));
  if (!items.length) return '';
  return `<section id="background" class="section background-section" aria-labelledby="background-title">
  <div class="container section-aside">
    ${sectionHeading('background-title', 'Background')}
    <div class="background-topics">
      ${items.map(([key, id, label, render]) => disclosure(label, render(data[key]) || '<p>No entries yet.</p>', { id })).join('\n')}
    </div>
  </div>
</section>`;
}

function contact(profile, links, emailConfig) {
  const request = profile.cvRequest;
  const recipient = emailConfig.fallbackEmail || profile.email;
  const draftUrl = request && recipient && `mailto:${recipient}?subject=${encodeURIComponent(request.subject)}&body=${encodeURIComponent(request.message)}`;
  return `<section id="contact" class="section contact-section" aria-labelledby="contact-title">
  <div class="container contact-panel">
    <div class="contact-copy">
      <h2 id="contact-title">Let’s talk.</h2>
      <p>Open to senior engineering roles, integration work, technical leadership, and community collaboration.</p>
      <address class="contact-links">
        ${profile.email ? `<a href="mailto:${esc(profile.email)}">${icon('mail')} ${esc(profile.email)}</a>` : ''}
        ${profile.phone ? `<a href="tel:${esc(profile.phone)}">${icon('phone')} ${esc(profile.phone)}</a>` : ''}
        ${profile.location ? `<span>${icon('pin')} ${esc(profile.location)}</span>` : ''}
      </address>
      <div class="social-links">${socialLinks(links, ['LinkedIn', 'GitHub', 'Medium', 'Stack Overflow'])}</div>
    </div>
    <div${request ? ' id="request-cv"' : ''}>
      <form class="contact-form" data-contact-form data-fallback-email="${esc(profile.email)}"${request ? ` data-cv-subject="${esc(request.subject)}" data-cv-message="${esc(request.message)}"` : ''} hidden>
        <div class="form-pair">
          <label>Name<input name="name" required autocomplete="name"></label>
          <label>Email<input name="email" type="email" required autocomplete="email"></label>
        </div>
        <label><span>Subject <span class="optional">(optional)</span></span><input name="subject"></label>
        <label>Message<textarea name="message" rows="4" required></textarea></label>
        <div class="form-footer">
          <button type="submit" class="button button-primary"><span data-submit-label>Send message</span> ${icon('arrow-up-right')}</button>
          <button type="reset" class="button button-secondary">Clear</button>
          <p class="form-status" data-contact-status role="status"></p>
        </div>
      </form>
      ${draftUrl ? `<noscript><a class="button button-secondary" href="${esc(draftUrl)}">${icon('mail')} Request CV by email</a></noscript>` : ''}
    </div>
    <script type="application/json" id="emailjs-config">${scriptJson(emailConfig)}</script>
  </div>
</section>`;
}

export function homePage(data, visible) {
  const { profile, socialLinks: links } = data;
  return [
    visible('hero') ? hero(profile, links, visible('projects'), visible('contact')) : `<h1 class="sr-only">${esc(profile.name)}</h1>`,
    visible('projects') ? selectedProjects(data.projects) : '',
    visible('professionalExperience') ? experience(data.professionalExperience) : '',
    visible('about') ? about(profile) : '',
    visible('technicalSkills') ? skills(data.technicalSkills) : '',
    visible('blog') ? writing(data.blog, links) : '',
    visible('testimonials') ? testimonials(data.testimonials) : '',
    background(data, visible),
    visible('contact') ? contact(profile, links, data.emailjsConfig) : ''
  ].filter(Boolean).join('\n');
}
