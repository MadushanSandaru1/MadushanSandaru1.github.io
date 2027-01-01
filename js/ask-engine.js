(function () {
  // Match whole words so Java, JavaScript, SQL and MySQL stay distinct.
  function normalize(value) {
    return String(value || '').normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
      .replace(/[’']/g, '').replace(/\be[ -]mail\b/g, 'email')
      .replace(/\blinked in\b/g, 'linkedin').replace(/\bgit hub\b/g, 'github')
      .replace(/\bnode[. ]js\b/g, 'nodejs').replace(/\b(?:js|java script)\b/g, 'javascript')
      .replace(/\b(?:springboot|spring-boot)\b/g, 'spring boot').replace(/\bapis\b/g, 'api')
      .replace(/[^a-z0-9+#]+/g, ' ').trim();
  }

  const greeting = /(?:hi+|hey+|hello+)(?:\s+(?:there|bot|assistant))?|good\s+(?:morning|afternoon|evening)|a+[yi]ubowan/;
  const englishThanks = /(?:thanks|thank\s+(?:you|u)|thx|ty)(?:\s+(?:a\s+lot|so\s+much|very\s+much))?(?:\s+for\s+(?:your|the)\s+(?:help|info(?:rmation)?))?/;
  const singlishThanks = /(?:(?:bohoma|godak)\s+)?i?sth?uth?i(?:yi?)?/i;
  const thanks = `(?:(?:ok(?:ay)?|hari)[\\s,]+)?(?:${englishThanks.source}|${singlishThanks.source})(?:[\\s,]+(?:bot|machan))?`;
  const separator = /[\s,.!?;:…–—\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]/u;
  const openingCourtesy = new RegExp(`^(?:(?<greeting>${greeting.source})|(?<thanks>${thanks}))(?:${separator.source}+|$)`, 'iu');
  const closingThanks = new RegExp(`(?:[\\s,;.!?]+(?:${thanks}))+${separator.source}*$`, 'iu');

  function readMessage(value, name) {
    let question = String(value || '').trim();
    const direct = (text) => ({ question, reply: { social: true, text, links: [] } });
    // Keep the last salutation if that's the whole message. Otherwise look up the actual question.
    let opening;
    while ((opening = openingCourtesy.exec(question))) {
      const rest = question.slice(opening[0].length);
      if (rest) {
        question = rest;
        continue;
      }
      if (opening.groups.thanks) {
        const singlish = singlishThanks.test(opening.groups.thanks) || /\b(?:hari|machan)\b/i.test(opening.groups.thanks);
        return direct(singlish ? 'Udaw karanna labunu eka gana sathutui!' : 'You’re welcome!');
      }
      const first = name.split(' ')[0];
      const hello = normalize(opening.groups.greeting);
      if (hello.startsWith('a')) return direct(`Ayubowan! ${first}ge projects gana monawada danaganna one?`);
      const salutation = hello.startsWith('good ') ? hello[0].toUpperCase() + hello.slice(1) : 'Hi';
      return direct(`${salutation}! What would you like to know about ${first}’s work?`);
    }
    question = question.replace(closingThanks, '').trim();
    const phrase = normalize(question);
    if (/^how are you(?: doing)?(?: today)?$/.test(phrase)) return direct('I’m ready to help! What would you like to explore?');
    if (/^(?:(?:oyaa?|oyaata|oyata) )?kohomada(?: (?:oyaa?|oyaata|oyata))?$/.test(phrase)) return direct('Hondin! Monawada danaganna one?');
    if (/^(?:bye(?: bye)?|goodbye|see you(?: later)?)$/.test(phrase)) return direct('Bye! Thanks for stopping by.');
    if (/^(?:gihin ennam|aayeth hambawemu)$/.test(phrase)) return direct('Hari, aayeth hambawemu!');
    return { question };
  }

  const filler = new Set((
    'a an the of on in at to for by from with and or about any all some i me my you your yours he his him they ' +
    'what whats which who how when where do does did is are was were has have had can could would will that this these those ' +
    'tell show share find give list listed include includes including know knows like please link links details detail ' +
    'write get available done complete completed such there been other more ge liyapu liyana liyala dannawada danne danna ' +
    'portfolio project projects work works worked built build made developed use uses used using based feature featured ' +
    'examples example many much total number most main top best relevant related technologies technology tech stack stacks ' +
    'eka eke ekak ekata ekakda eken ekenda ekedi ekakuth mona monawa monawada monawadha monada monavada ' +
    'mokak mokakda mokakdha mokadda kiyak keeyak kiyala kiyanna kiyanawada kiyannako pennanna penwanna balanna denna denawada ' +
    'mata mage oya oyaa oyage oyaage eyage eya me de gana gena saha hari ho walin wala walata walada wage tika tikak ' +
    'thiyena tiyena thiyenawada thiyenawa thiyenne thiyenneko tiyenawada tiyenne karana karanna karanne karanawada ' +
    'karapu karala kala karanawa hadapu hadala haduwe hadana haduwa da nam nathnam'
  ).split(/\s+/));
  const singlishWords = /\b(?:eka\w*|eke\w*|m[ou](?:na|kak|kadd)\w*|kohe\w*|kaw[du]\w*|kiya\w*|denna|penn\w*|oyaa?\w*|mage|mata|w[ae]da|dan\w*|d[ae]nata|kar[ae]\w*|hada\w*|th?iye\w*|g[ae]na|id[ae]n|k[ae]mati|inne|inney|keey\w*|kiyad\w*|walin|walata|puluwan\w*|saha)\b/;
  const projectIntent = /\b(projects?|built|build|developed|hadapu|hadala|haduwe|worked? on|work on)\b/;
  const stackIntent = /\b(stack|technolog(?:y|ies)|tools?|frameworks?|programming languages?|built with|use[ds]?|using|walin|hadala)\b/;
  const roleIntent = /\b(roles?|positions?|jobs?|employer|compan(?:y|ies)|career|experience|responsibilities|duties|intern(?:ship)?|work history|where.*work|works? (?:at|for)|work.*where|(?:w[ae]da|work|job eka) karan\w*|rassawa|rakiyawa|working|what do you do)\b/;
  const topicIntents = [
    ['focusAreas', /\b(areas? of focus|focus areas?|specialties|specialities)\b/],
    ['personalSkills', /\b(?:(?:soft|personal|interpersonal) skills?|leadership skills?)\b/],
    ['education', /\b(education|educational background|academic background|stud(?:y|ied|ies)|qualifications?|degree|university|college|school|graduat\w*|cgpa|gpa|adhyapan\w*|sudusukam|igena gaththe)\b/],
    ['publications', /\b(publications?|published papers?|research(?: papers?)?|papers?)\b/],
    ['blog', /\b(blogs?|articles?|writing|written|wrote|posts?)\b/],
    ['certificateCourses', /\b(certificates?|certifications?|certified|courses?|credentials?|certs?)\b/],
    ['awardsCompetitions', /\b(awards?|competitions?|honou?rs?|prizes?|achievements?|won|jayagrahana)\b/],
    ['volunteerExperience', /\b(volunteer\w*|voluntary|memberships?)\b/],
    ['testimonials', /\b(testimonials?|recommendations?|references?|recommended)\b/],
    ['communitySessions', /\b(community sessions?|workshops?|webinars?|talks?)\b/],
    ['technicalSkills', /\b(programming languages?|technical (?:skills?|background)|skill sets?|skillsets?|skills?|(?:tech )?stack(?! overflow)|technologies|frameworks?|tools|dakshatha)\b/],
    ['languages', /\b(languages?|speak\w*|spoken|bhasha|basa)\b/],
    ['interests', /\b(interests?|interested|hobb(?:y|ies)|free time|for fun|kemathi|kamathi)\b/]
  ];

  const source = (label, href) => ({ label, href });
  const projectLink = (p) => source(p.name, p.href);
  const words = (value) => normalize(value).split(' ').filter(Boolean);
  const within = (text, phrase) => Boolean(phrase) && (' ' + text + ' ').includes(' ' + phrase + ' ');
  const fields = (...values) => normalize(values.flat().filter(Boolean).join(' '));
  const hasWords = (text, tokens) => tokens.every((word) => within(text, word));
  const projectSlug = (p) => normalize(p.href.split('/').pop().replace('.html', ''));

  const result = (text, links, project) => ({ text, links, project });
  const archive = source('All projects', 'projects.html');
  const experience = source('Work experience', '#professional-experience');

  function projectDetail(project, { query, keys, say, fallback }) {
    const links = [projectLink(project)];
    const identifiers = fields(project.name, projectSlug(project));
    const detailTerms = keys.filter((word) => !within(identifiers, word) &&
      !/^(?:its?|that|this|do|does|overview|explain|description|describe|solution|platform|please|used|built|with|technologies|frameworks?|tools?|programming|languages?|kohomada|hadanna)$/.test(word));
    let text = project.summary || project.name;
    if (/\b(github|repo(?:sitory)?|source(?: code)?|demo|live)\b/.test(query)) {
      const demo = /\b(demo|live)\b/.test(query);
      const url = demo ? project.demo : project.repo;
      const label = demo ? 'Live demo' : 'Source code';
      if (url) links.unshift(source(label, url));
      text = url ? say(`${project.name} links to its ${label.toLowerCase()}.`, `${project.name} eke ${label.toLowerCase()} link eka meka.`)
        : say(`The portfolio doesn’t list a ${label.toLowerCase()} link for ${project.name}.`,
          `${project.name} sandaha ${label.toLowerCase()} link ekak portfolio eke dala ne.`);
    } else if (stackIntent.test(query) && project.tech.length) {
      if (!hasWords(fields(project.tech), detailTerms)) return fallback(projectLink(project));
      text = say(`The project uses ${project.tech.join(', ')}.`, `Me project eka hadanna ${project.tech.join(', ')} use karala thiyenawa.`);
    } else if (/\b(impact|results?|clients?|how many|keey\w*|kiyad\w*|achieve\w*)\b/.test(query) && project.impact) {
      text = `${project.name} — ${project.impact}.`;
    } else if (/\b(problem|challenge|solve\w*|prashna\w*)\b/.test(query) && project.challenge) {
      text = project.challenge;
    } else if (/\b(features?|capabilities|karanne|does it do|what was built)\b/.test(query) && project.features.length) {
      text = project.features.slice(0, 3).join(' · ');
    } else if (detailTerms.length) {
      text = [project.summary, project.impact, project.challenge, ...project.features].find((detail) => detail && hasWords(normalize(detail), detailTerms));
      if (!text) return fallback(projectLink(project));
    }
    return result(text, links, project.href);
  }

  function topicAnswer(key, filterTerms, { data, query, say, fallback }) {
    const group = data.topics[key];
    if (!group) return fallback();
    const ref = source(group.label, group.href);
    const entries = group.entries.filter((item) => hasWords(fields(item.name, item.detail, item.keywords || []), filterTerms));
    if (!entries.length) return fallback(ref);
    if ((key === 'technicalSkills' || key === 'personalSkills') && !filterTerms.length) {
      const sample = entries.slice(0, 4).flatMap((item) => item.detail.split(', ').slice(0, 2));
      const label = group.label.toLowerCase();
      return result(say(`Listed ${label} include ${sample.join(', ')}.`, `${sample.join(', ')} kiyanne portfolio eke thiyena ${label} walin kihipayak.`), [ref]);
    }
    const count = /\b(how many|total|keey\w*|kiyad\w*)\b/.test(query);
    const limit = key === 'education' || (filterTerms.length && !count) ? 1 : 3;
    const sample = entries.slice(0, limit);
    const describe = (item) => item.detail ? `${item.name} — ${item.detail}` : item.name;
    const text = sample.map((item) => sample.length === 1 || key === 'languages' ? describe(item) : item.name).join('\n');
    const lead = count ? say(`${entries.length} matching ${entries.length === 1 ? 'entry' : 'entries'} in ${group.label}.\n`,
      `${group.label} kotase galapena satahan ${entries.length}k thiyenawa.\n`) : '';
    const links = sample.filter((item) => item.url).map((item) => source(item.name, item.url));
    return result(lead + text, [...links, ref]);
  }

  function projectResults(projects, { query, terms, say, fallback }) {
    if (!projects.length) return fallback();
    const featured = /\b(featured|selected|top|best|highlights?)\b/.test(query);
    const groups = query.split(/\b(?:or|ho|nathnam)\b/).map((part) => terms(part).filter(
      (word) => !['selected', 'highlight', 'highlights', 'karala', 'keeyak', 'keeyada', 'kiyada'].includes(word)));
    const matches = projects.filter((project) => {
      if (featured && !project.featured) return false;
      const search = fields(project.name, project.tech, project.category, project.type, project.features);
      return groups.some((group) => hasWords(search, group));
    });
    if (!matches.length) return fallback(archive);
    const count = matches.length;
    const technologies = [...new Set(matches.flatMap((project) => project.tech))]
      .filter((tech) => within(query, normalize(tech)) && matches.every((project) => project.tech.includes(tech)));
    const qualifier = technologies.join(' and ');
    const subject = count === 1 ? 'project' : 'projects';
    const amount = count === 1 ? 'project ekak' : `projects ${count}k`;
    let text = say(`I found ${count} matching ${subject} in the portfolio.`, `Me prashnayata galapena ${amount} portfolio eke thiyenawa.`);
    if (qualifier) text = say(`${count} ${subject} ${count === 1 ? 'lists' : 'list'} ${qualifier} in the technology stack.`,
      `${qualifier} use karapu ${amount} portfolio eke thiyenawa.`);
    if (count === 1) {
      const project = matches[0];
      text = qualifier ? say(`${project.name} lists ${qualifier} in its technology stack.`,
        `${project.name} project eke ${qualifier} use karala thiyenawa.`) : [project.name, project.summary].filter(Boolean).join(' — ');
    }
    return result(text, [...matches.map(projectLink), ...(count > 4 ? [archive] : [])], count === 1 ? matches[0].href : undefined);
  }

  function workAnswer(first, lookup) {
    const { data, query, terms, say, fallback } = lookup;
    const roles = data.roles;
    const active = roles.find((role) => !role.endDate || /^present$/i.test(role.endDate));
    if (/\bexperience\b/.test(query)) {
      const skillTerms = terms(query.replace(/\b(experience|professional|industry|software|engineering|career|current|previous|past|years?|long|since|start\w*|awurudu|aurudu|kawada|idan|w[ae]da|dan)\b/g, ' '));
      if (skillTerms.length) return topicAnswer('technicalSkills', skillTerms, lookup);
    }
    const employer = query.match(/\b(?:works?|working) (?:at|for) (.+)$/);
    if (employer && !/\b(where|which|what|kohe\w*)\b/.test(query)) {
      const matches = roles.filter((role) => hasWords(normalize(role.company), terms(employer[1])));
      if (!matches.length) return fallback(experience);
    }
    const past = /\b(previous|past|before|earlier|kalin|issara|history)\b/.test(query);
    const intern = /\bintern(?:ship)?\b/.test(query);
    if (/\b(how long|how many years|years of experience|awurudu|aurudu|since when|kawada idan)\b/.test(query)) {
      const start = [...roles].filter((role) => role.startDate).sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))[0]?.startDate;
      if (start) return result(say(`${first}’s published work history starts in ${start}.`, `${first}ge work experience eka patan ganne ${start} idan.`), [experience]);
    }
    const history = /\b(history|career|experience)\b/.test(query) && !/\bcurrent\b/.test(query);
    if (past || intern || history) {
      const matches = roles.filter((r) => intern ? /intern/i.test(r.jobTitle) : !past || r !== active);
      if (!matches.length) return fallback(experience);
      return result(matches.map((r) => `${r.jobTitle}, ${r.company} (${r.startDate} – ${r.endDate || 'Present'})`).join('\n'), [experience]);
    }
    if (active && /\b(responsibilities|duties)\b/.test(query)) {
      const details = active.responsibilities?.slice(0, 2).join(' ') || active.summary;
      if (details) return result(details, [experience]);
    }
    if (active) return result(say(`${first} is a ${active.jobTitle} at ${active.company}${active.startDate ? ' (' + active.startDate + ' – present)' : ''}.`,
      `${first} dan ${active.company} eke ${active.jobTitle} kenek widihata wada karanawa${active.startDate ? ' (' + active.startDate + ' idan)' : ''}.`), [experience]);
    return fallback(experience);
  }

  function answer(question, data, contextProject) {
    const message = readMessage(question, data.name);
    if (message.reply) return message.reply;
    const query = normalize(message.question);
    const say = (english, singlish) => singlishWords.test(query) ? singlish : english;
    const first = data.name.split(' ')[0];
    const ownerWords = words(data.name).flatMap((name) => {
      const spellings = [name, name.replace('dh', 'd')];
      return spellings.flatMap((word) => [word, word + 's', word + 'ge']);
    });
    const terms = (value) => [...new Set(words(value).filter((word) => !filler.has(word) && !ownerWords.includes(word)))];
    const about = source('Portfolio', data.bioLink);
    const contact = source('Contact section', '#contact');
    const fallback = (link = data.contact ? contact : about) => ({ unanswered: true, ...result(say(
      'I couldn’t find that detail in the portfolio. Try a project name, a skill, or a contact question.',
      'E wistharaya portfolio eke hoyaganna bari una. Project ekak, skill ekak, nathnam contact details gana ahanna.'
    ), [link]) });

    const keys = terms(query);
    const lookup = { data, query, keys, terms, say, fallback };
    const isProjectQuestion = projectIntent.test(query);
    const topic = topicIntents.find(([, pattern]) => pattern.test(query));
    const knownTech = data.projects.some((p) => p.tech.some((tech) => keys.length && hasWords(normalize(tech), keys)));
    const named = data.projects.filter((p) => {
      const slug = projectSlug(p);
      const fullName = normalize(p.name);
      if (within(query, slug) || within(query, fullName)) return true;
      return (isProjectQuestion || !topic || keys.length > 1) && !knownTech && keys.length && hasWords(fields(fullName, slug), keys);
    });

    // A named project takes precedence over a general GitHub, skills or experience question.
    if (named.length === 1) return projectDetail(named[0], lookup);
    if (named.length > 1) return result(say('These project pages match your question.', 'Me prashnayata galapena projects mewa.'), named.map(projectLink));
    const current = data.projects.find((p) => p.href === contextProject);
    const followUp = /\b(this project|that project|its|it use[ds]?|me project|eke stack|eke features)\b/.test(query) ||
      (!isProjectQuestion && !/\b(your|his|oyage)\b/.test(query) && /\b(tech stack|features?|source code|live demo|impact)\b/.test(query));
    if (current && followUp) return projectDetail(current, lookup);
    if (/\b(how many|keey\w*|kiyad\w*|kiyak)\b/.test(query) && !/\bprojects?\b/.test(query)) {
      const termsToCount = keys.filter((word) => !/^(?:keey|kiyad)/.test(word));
      const hits = data.projects.filter((p) => termsToCount.length && hasWords(normalize(p.impact), termsToCount));
      if (hits.length === 1) return result(hits[0].impact, [projectLink(hits[0])], hits[0].href);
    }

    if (data.cvRequest && /\b(cv|c v|resume|curriculum vitae)\b/.test(query) &&
        (!topic || /\b(request|copy|share|send|download|link)\b/.test(query))) {
      return { action: 'request-cv', ...result(say(`Use the contact form to request ${first}’s CV by email.`,
        `${first}ge CV eka email eken ganna contact form eken request ekak yawanna.`), [source('Request CV', data.cvRequest)]) };
    }
    const wantsPhone = /\b(phone|telephone|mobile (?:number|no|eka)|(?:contact|your|oyage) number|number eka|call|durakathana)\b/.test(query);
    const wantsEmail = /\b(email|gmail|mail)\b/.test(query);
    if (!isProjectQuestion && (wantsEmail || wantsPhone)) {
      const { email, phone } = data.contact || {};
      const values = [wantsEmail && email, wantsPhone && phone].filter(Boolean);
      if (!values.length) return fallback();
      const links = [];
      if (wantsEmail && email) links.push(source(`Email ${first}`, 'mailto:' + email));
      if (wantsPhone && phone) links.push(source(`Call ${first}`, 'tel:' + phone));
      return result(values.join(' · '), [...links, contact]);
    }
    if (/\b(get in touch|reach (?:you|him|out)|contact|sambandha|samaga katha)\b/.test(query) && data.contact) {
      const { email, phone } = data.contact;
      const details = [email, phone].filter(Boolean);
      return result(details.length ? details.join(' · ') : say('Use the portfolio contact form.', 'Portfolio contact form eka use karanna.'), [contact]);
    }

    // Search within the requested collection before looking across projects with the same technology.
    if (topic && !isProjectQuestion) {
      const [key, pattern] = topic;
      const remaining = query.replace(new RegExp(pattern.source, 'g'), ' ')
        .replace(/\b(schooling|professional|background|earn(?:ed)?|attend(?:ed)?|get|completed?|highest|level|field|published|read|available|do you have|went|to|karala|gatthe|gaththe|keey\w*|kiyad\w*)\b/g, ' ');
      const filters = terms(remaining).filter((term) => !(key === 'blog' && term === 'medium'));
      if (key === 'technicalSkills' && /\bprogramming languages?\b/.test(query)) filters.push('programming');
      return topicAnswer(key, filters, lookup);
    }
    const profile = data.profiles.find((item) => within(query.replace('stackoverflow', 'stack overflow'), normalize(item.platform)));
    if (profile && !isProjectQuestion) {
      return result(say(`Here’s ${first}’s ${profile.platform} profile.`, `Me ${first}ge ${profile.platform} profile eka.`), [source(profile.platform, profile.url)]);
    }
    if (roleIntent.test(query) && !isProjectQuestion && data.roles.length) return workAnswer(first, lookup);
    if (/\b(location|based|live|lives|located|country|where.*from|kohe\w*|inne)\b/.test(query) && !isProjectQuestion && data.location) {
      return result(say(`${first} is based in ${data.location}.`, `${first}ge location eka ${data.location}.`), [source('Location', data.locationLink)]);
    }
    if (/\b(who (?:are you|is)|about (?:him|you|yourself)|introduce|speciali[sz]\w*|your name|oyage nama|kawda|kawuda|oya g[ae]na)\b/.test(query) &&
        (keys.length === 0 || keys.every((word) => ['are', 'yourself', 'introduce', 'kawda', 'kawuda', 'nama', 'name', 'specialize', 'specialization'].includes(word)))) {
      return result([data.name, data.bio].filter(Boolean).join(' — '), [about]);
    }

    if (isProjectQuestion || knownTech) return projectResults(data.projects, lookup);
    if (keys.length) {
      // A title or a named skill can be a useful question on its own.
      for (const [key, group] of Object.entries(data.topics)) {
        if (group.entries.some((item) => hasWords(fields(item.name, item.keywords || []), keys) ||
            (key === 'technicalSkills' && hasWords(fields(item.detail), keys)))) return topicAnswer(key, keys, lookup);
      }
    }
    if (/^(?:help|what can i ask(?: you)?|what can you do)$/.test(query)) {
      const links = [data.projects.length && archive, data.contact && contact].filter(Boolean);
      return { help: true, ...result(say('Ask about a project, my work experience, or how to get in touch.',
        'Projects, work experience, saha contact details gana ahanna puluwan.'), links.length ? links : [about]) };
    }
    return fallback();
  }

  window.PortfolioAnswer = answer;
  window.PortfolioLanguage = {
    normalize,
    readMessage,
    words: (value) => words(value).filter((word) => !filler.has(word)),
    topic: (query) => topicIntents.find(([, pattern]) => pattern.test(query))?.[0],
    isSinglish: (value) => singlishWords.test(normalize(value))
  };
})();
