import { esc, icon } from './html.mjs';
import { projectPath } from './projects.mjs';

// Only index fields that a visitor can read in the published sections.
export function portfolioKnowledge(data, visible) {
  const { profile } = data;
  const entry = (name, detail, url, keywords, passage) => ({ name, detail, url: url || undefined, keywords, passage });
  const topics = {};
  function topic(key, label, anchor, select) {
    if (visible(key) && data[key].length) {
      topics[key] = { label, href: '#' + anchor, entries: data[key].map(select) };
    }
  }
  const skills = (item) => entry(item.category, item.skills.join(', '));
  if (visible('about') && profile.focusAreas?.length) {
    topics.focusAreas = { label: 'Areas of focus', href: '#about',
      entries: profile.focusAreas.map((item) => entry(item.title, item.description)) };
  }
  topic('technicalSkills', 'Technical skills', 'technical-skills', skills);
  topic('personalSkills', 'Personal skills', 'personal-skills', skills);
  topic('education', 'Education', 'education', (item) =>
    entry(item.degree, [item.institute, item.period, item.grade].filter(Boolean).join(' · '), null, item.coursework, item.description));
  topic('blog', 'Writing', 'blog', (item) => entry(item.title, item.description, item.link, item.tags));
  topic('publications', 'Publications', 'publications', (item) =>
    entry(item.title, [item.publisher, item.date].filter(Boolean).join(' · '), item.link, item.tags, item.description));
  topic('certificateCourses', 'Courses and certifications', 'certificate-courses', (item) =>
    entry(item.name, item.issuer, item.credentialUrl || item.credentials?.[0]?.url, item.skillsCovered));
  topic('awardsCompetitions', 'Awards and competitions', 'awards-competitions', (item) =>
    entry(item.name, [item.result, item.organizer, item.date].filter(Boolean).join(' · '), null, null, item.description));
  topic('volunteerExperience', 'Volunteering', 'volunteer-experience', (item) =>
    entry(item.role, [item.organization, item.period].filter(Boolean).join(' · '), null, null, item.description));
  topic('languages', 'Languages', 'languages', (item) => entry(item.language, item.proficiency));
  topic('interests', 'Interests', 'interests', (item) => entry(item));
  topic('testimonials', 'Recommendations', 'testimonials', (item) =>
    entry(item.personName, [item.role, item.organization].filter(Boolean).join(' · '), item.profileUrl, null, item.message));
  topic('communitySessions', 'Community sessions', 'community-sessions', (item) =>
    entry(item.title, item.description, item.slidesUrl || item.recordingUrl));

  return {
    name: profile.name,
    bio: visible('about') ? profile.shortSummary : visible('hero') ? profile.tagline : undefined,
    bioLink: visible('about') ? '#about' : visible('hero') ? '#hero' : 'index.html',
    contact: visible('contact') ? { email: profile.email, phone: profile.phone } : undefined,
    location: visible('hero') || visible('contact') ? profile.location : undefined,
    locationLink: visible('hero') ? '#hero' : '#contact',
    resume: visible('hero') ? profile.resume?.downloadUrl : undefined,
    profiles: data.socialLinks.filter(({ platform, url }) =>
      url && ['LinkedIn', 'GitHub', 'Medium', 'Stack Overflow'].includes(platform)).map(({ platform, url }) => ({ platform, url })),
    roles: visible('professionalExperience') ? data.professionalExperience.map(
      ({ jobTitle, company, startDate, endDate, summary, responsibilities, achievements, technologies }) =>
        ({ jobTitle, company, startDate, endDate, summary, responsibilities, achievements, technologies })) : [],
    projects: visible('projects') ? data.projects.map((project) => ({
      name: project.name, href: projectPath(project), featured: project.featured,
      category: project.category, type: project.type, tech: project.techStack || [],
      summary: project.description, impact: project.highlight, challenge: project.problemSolved,
      features: project.keyFeatures || [], repo: project.githubUrl || undefined, demo: project.demoUrl || undefined
    })) : [],
    topics
  };
}

export function askPanel(data, visible, root, kind) {
  const starters = [
    visible('projects') && data.projects.length && (data.projects.some((project) => project.techStack?.includes('Apache Camel'))
      ? 'Which projects use Apache Camel?' : 'What projects have you built?'),
    visible('professionalExperience') && 'Dan wada karanne koheda?',
    visible('contact') && data.profile.email && 'Email address eka mokakda?'
  ].filter(Boolean);
  return `<div id="portfolio-assistant" class="ask-overlay" role="dialog" aria-modal="true" aria-labelledby="ask-title" data-root="${root}" data-page="${kind}" hidden>
    <div class="ask-backdrop" data-ask-close></div>
    <div class="ask-panel">
      <header class="ask-head">
        <span class="ask-mark" aria-hidden="true">${icon('chat')}</span>
        <div><h2 id="ask-title" tabindex="-1">Ask my portfolio</h2><p>Ask a question in English or Singlish.</p></div>
        <button class="icon-button ask-close" type="button" aria-label="Close portfolio assistant" data-ask-close>${icon('close')}</button>
      </header>
      <div class="ask-scroll" tabindex="-1">
        ${starters.length ? `<div class="ask-starters">
          <p>Try a question</p>
          ${starters.map((question) => `<button type="button" data-ask-question>${esc(question)} ${icon('arrow')}</button>`).join('\n')}
        </div>` : ''}
        <div class="ask-log" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions"></div>
      </div>
      <div class="ask-model-state" data-ask-state hidden>
        <p role="status" data-ask-status></p>
        <div class="ask-model-actions">
          <button type="button" class="button button-primary" data-ask-download hidden>Download &amp; answer</button>
          <button type="button" class="button button-secondary" data-ask-sources hidden>Use portfolio sources</button>
          <button type="button" class="button button-secondary" data-ask-stop hidden>Stop</button>
        </div>
      </div>
      <form class="ask-form">
        <label class="sr-only" for="ask-question">Your portfolio question</label>
        <input id="ask-question" name="question" type="text" maxlength="400" placeholder="Ask about the portfolio…" enterkeyhint="send" autocomplete="off" required>
        <button class="button button-primary ask-send" type="submit" aria-label="Send question">${icon('arrow-up')}</button>
      </form>
    </div>
  </div>`;
}
