(function () {
  const language = window.PortfolioLanguage;
  const link = (label, href) => ({ label, href });
  const unique = (items) => [...new Set(items)];
  const distinctLinks = (links) => [...new Map(links.map((item) => [item.href, item])).values()];
  const topics = [
    ['current employer', 'where he goes to work, who employs him and his current role'],
    ['work history', 'previous jobs, internships and career progression'], ['education', 'where and what he studied'],
    ['technical skills', 'tools, programming languages and frameworks'], ['projects', 'systems he built and how they work'],
    ['email', 'contact him in writing'], ['phone', 'call him'], ['location', 'where he lives or is based'],
    ['CV', 'request his résumé through the contact form'], ['articles', 'read his blog posts'], ['publications', 'research papers'],
    ['certifications', 'courses and credentials'], ['awards', 'prizes and competitions'], ['volunteering', 'community service'],
    ['recommendations', 'what colleagues said'], ['interests', 'hobbies and free time'], ['not in portfolio', 'unrelated or private information']
  ];
  const searchTopics = topics.map(([label]) => label);
  const terms = (text) => language.words(text).map((word) => {
    if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
    return word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
  });

  // Expand common ways of asking in either language before ranking public passages.
  const queryVocabulary = [
    [/\b(?:w[ae]da|work) karan\w*|where (?:do you|does he|he|you) (?:currently )?works?\b|current (?:job|role|employer)/g, ' current employer '],
    [/\b(?:earns? a living|clocks? in|who employs (?:him|you)|(?:is he|are you) employed by|workplace|place of work|employment status|occupation)\b/g, ' current employer '],
    [/\bwho (?:puts?|has) (?:him|you) on (?:the|their) payroll\b/g, ' current employer '],
    [/\b(?:how much (?:does he|do you) (?:make|earn)|salary|pay rate|compensation)\b/g, ' salary '],
    [/\b(?:previous (?:work|role|company)|work history|which companies|career path)\b/g, ' work history employer '],
    [/\b(?:about (?:this|the) portfolio|what is (?:his|your) portfolio about)\b/g, ' about profile '],
    [/\b(?:koheda inne|inne koheda|based in|live in)\b/g, ' location '],
    [/\b(?:igena gat\w*|adhy[aā]pan\w*|sudusukam|study|studied|university|degree)\b/g, ' education university degree '],
    [/\b(?:email|gmail|mail address|iyum)\b/g, ' email '],
    [/\b(?:durakathana|call|contact number|mobile number)\b/g, ' phone '],
    [/\b(?:samaga katha|sambandha|reach (?:him|you)|get in touch)\b/g, ' contact '],
    [/\b(?:resume|curriculum vitae)\b/g, ' cv '],
    [/\b(?:liyapu|liyana|lipi|articles?|posts?|tutorials?|written)\b/g, ' writing article '],
    [/\b(?:paryeshana|papers?)\b/g, ' research publication '],
    [/\b(?:daki?shatha|hakiyawa|danuma|good at|proficient|tech stack)\b/g, ' technical skills '],
    [/\b(?:palapurudda|athdakeem|experience)\b/g, ' experience '],
    [/\b(?:throttl\w*|rate limit\w*)\b/g, ' rate limiting '],
    [/\b(?:surges?|spikes?|excessive requests|too many requests|(?:high|heavy) traffic)\b/g, ' rate limiting load balancing '],
    [/\b(?:reviewers?|colleagues|coworkers)\b/g, ' testimonials '],
    [/\b(?:text messages?|sms)\b/g, ' sms notification '],
    [/\b(?:reco[m]+end\w* projects?|hondama projects?)\b/g, ' featured project '],
    [/\b(?:wenasa|wena[s]?kama|dek[ae] athara)\b/g, ' compare ']
  ];

  function buildIndex(data) {
    const records = [];
    function add(kind, title, facts, tags, links, aliases = []) {
      const content = facts.flat().filter(Boolean);
      if (!content.length || !links.length) return;
      const keywords = [title, tags, aliases].flat(2).filter(Boolean).join(' ');
      const tokens = terms(keywords + ' ' + content.join(' '));
      const counts = new Map();
      for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
      records.push({ id: records.length, kind, title, facts: content, links, aliases, counts,
        headings: new Set(terms(keywords)), length: tokens.length });
    }
    if (data.bio) add('profile', data.name, [data.bio], 'about introduction profile specialize', [link('About ' + data.name, data.bioLink)]);
    if (data.contact) {
      const { email, phone } = data.contact;
      const contact = link('Contact section', '#contact');
      if (email) add('email', 'Email address', [data.name + '’s email address is ' + email + '.'], 'contact email reach',
        [link('Email ' + data.name.split(' ')[0], 'mailto:' + email), contact]);
      if (phone) add('phone', 'Phone number', [data.name + '’s phone number is ' + phone + '.'], 'contact phone telephone', [link('Call ' + data.name.split(' ')[0], 'tel:' + phone), contact]);
    }
    if (data.cvRequest) add('cv', 'Request CV', ['Visitors can request a copy of the CV through the contact form. ' + data.name + ' shares it personally by email.'],
      'cv resume curriculum vitae request copy', [link('Request CV', data.cvRequest)]);
    if (data.location) add('location', 'Location', [data.name + ' is based in ' + data.location + '.'], 'country lives location', [link('Location', data.locationLink)]);
    for (const item of data.profiles) add('social', item.platform, [data.name + ' has a ' + item.platform + ' profile.'], 'social profile', [link(item.platform, item.url)]);
    for (const p of data.projects) {
      const aliases = [p.name, p.href.split('/').pop().replace('.html', '').replace(/-/g, ' '), ...(p.name.match(/\(([^)]+)\)/)?.slice(1) || [])];
      const links = [link(p.name, p.href)];
      if (p.repo) links.push(link('Source code', p.repo));
      if (p.demo) links.push(link('Live demo', p.demo));
      add('project', p.name, [p.summary, p.impact, p.challenge, p.features, p.tech.length && 'Technologies include ' + p.tech.join(', ') + '.'],
        [p.category, p.type, p.tech, p.featured && 'featured'], links, aliases);
    }
    for (const role of data.roles) {
      const current = !role.endDate || /^present$/i.test(role.endDate);
      const title = role.jobTitle + ' at ' + role.company;
      const period = [role.startDate, role.endDate || 'Present'].filter(Boolean).join(' – ');
      add('work', title, [title + ' (' + period + ').', role.summary, role.responsibilities || [], role.achievements || [],
        role.technologies?.length && 'Technologies include ' + role.technologies.join(', ') + '.'],
      ['work experience employer career', current && 'current employer', role.technologies || []], [link('Work experience', '#professional-experience')]);
    }
    for (const [kind, group] of Object.entries(data.topics)) {
      for (const item of group.entries) {
        const links = [link(group.label, group.href)];
        if (item.url) links.unshift(link(item.name, item.url));
        add(kind, item.name, [[item.name, item.detail].filter(Boolean).join(' — '), item.passage,
          item.keywords?.length && item.keywords.join(', ')], [group.label, item.keywords || []], links);
      }
    }
    const documentFrequency = new Map();
    for (const record of records) {
      for (const word of record.counts.keys()) documentFrequency.set(word, (documentFrequency.get(word) || 0) + 1);
    }
    const averageLength = records.reduce((sum, r) => sum + r.length, 0) / (records.length || 1);
    return { data, records, documentFrequency, averageLength };
  }

  function passage(record, keys, query, singlish) {
    const relevance = (fact) => {
      const words = new Set(terms(fact));
      return keys.filter((word) => words.has(word)).length;
    };
    const ordered = record.facts.map((text, position) => ({ text, position, score: relevance(text) }))
      .sort((a, b) => b.score - a.score || a.position - b.position);
    const stack = record.facts.find((f) => f.startsWith('Technologies include '));
    const asksStack = /\b(tech\w*|stack|frameworks?|tools?|built with)\b/.test(query);
    const asksEmployer = record.kind === 'work' && /\b(kohe\w*|where|employ(?:er|s|ed)|payroll|company|current role|earns? a living)\b/.test(query);
    const facts = asksEmployer ? [record.facts[0]] : unique([asksStack && stack, record.facts[0], ...ordered.map((f) => f.text)]).filter(Boolean).slice(0, 4);
    const links = record.kind === 'project' && !/\b(github|repo\w*|source|code|demo|live)\b/.test(query) ? record.links.slice(0, 1) : record.links;
    let lead = '';
    if (singlish && record.kind === 'email') lead = 'Email address eka ' + links[0].href.slice(7) + '. ';
    if (singlish && record.kind === 'work') {
      const [role, company] = record.title.split(' at ');
      lead = company + ' eke ' + role + ' widihata wada ' + (record.headings.has('current') ? 'karanawa. ' : 'kala. ');
    }
    const text = lead + facts.map((fact) => /[.!?]$/.test(fact) ? fact : fact + '.').join(' ');
    const highlight = ordered.find((f) => f.text !== stack)?.text || facts[0];
    return { id: record.id, title: record.title, aliases: record.aliases, text: text.slice(0, 950), highlight, localText: lead.trim(), links };
  }

  // An explicit technology or feature filter must hold for the same project.
  function requestedStack(query) {
    const after = query.match(/\b(?:use[ds]?|using|built with) (.+)$/)?.[1];
    const before = query.match(/^(.+?) (?:use karapu|walin hadapu) projects?\b/)?.[1];
    const filter = after || before;
    if (!filter || /\b(how|why|however|instead|compare|differ|for|to)\b/.test(filter)) return [];
    return filter.split(/\b(?:or|ho|nathnam)\b/).map(terms).filter((group) => group.length);
  }

  function retrieve(message, index, previous = [], pageProject, searchPhrase = '') {
    const { data, records, averageLength, documentFrequency } = index;
    const { question, reply } = language.readMessage(message, data.name);
    if (reply) return { question, quick: { ...reply, ids: previous }, evidence: [], canRewrite: false, mustMention: [] };
    const query = language.normalize(question);
    const singlish = language.isSinglish(question);
    const expanded = queryVocabulary.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement),
      language.normalize([question, searchPhrase].filter(Boolean).join(' ')));
    const keys = unique(terms(query + ' ' + expanded)).filter((word) => !terms(data.name).includes(word));
    const isProject = /\b(projects?|hadapu|hadala|build|built|developed)\b/.test(expanded);
    const named = records.filter((r) => r.aliases.some((alias) => (' ' + query + ' ').includes(' ' + language.normalize(alias) + ' ')));
    const pageRecord = pageProject && records.find((r) => r.kind === 'project' && r.links[0].href === pageProject);
    const context = pageRecord && (!previous.length || /\b(this project|me project)\b/.test(query)) ? [pageRecord.id] : previous;
    const followUp = context.length > 0 && /\b(its|it (?:do|use|solve)|those|these(?! days)|both|this project|that project|their|me (?:project|deka)|ewa|deke|eke (?:tech|challenge|stack|features))\b/.test(query);
    const selected = named.length ? named : followUp && context.length ? records.filter((r) => context.includes(r.id)) : records;
    const projectContext = selected.length === 1 && selected[0].kind === 'project' ? selected[0].links[0].href : undefined;
    const quick = window.PortfolioAnswer(question, data, projectContext);
    const usefulHint = !quick.unanswered;
    const preferred = usefulHint ? quick.links[0]?.href : undefined;
    const projectLinks = quick.links.filter((item) => item.href.startsWith('projects/'));
    const count = /\b(how many|total|kiyak|keey\w*|kiyad\w*)\b/.test(query);
    const reasons = /\b(why|how|compare|difference|explain|kohomada|wenasa|aeyi)\b/.test(query);
    const evidence = [];
    // Enumerations need an exhaustive source, even when only a few individual passages fit.
    if (!named.length && !followUp && isProject && (!reasons || count) && usefulHint && projectLinks.length) {
      evidence.push({ id: null, members: records.filter((r) => r.kind === 'project' && projectLinks.some((l) => l.href === r.links[0].href)).map((r) => r.id), title: 'Matching portfolio projects',
        text: quick.text + ' Projects (' + projectLinks.length + '): ' + projectLinks.map((l) => l.label).join('; ') + '.',
        links: projectLinks });
    }
    const directLinks = quick.links.map((item) => item.href).filter((href) =>
      href === data.cvRequest || /^(?:mailto:|tel:|assets\/)/.test(href) || data.profiles.some((p) => p.url === href));
    const topic = language.topic(expanded);
    const narrow = usefulHint && !named.length && !followUp && directLinks.length > 0;
    const contact = usefulHint && preferred === '#contact';
    let scope = selected;
    if (narrow) scope = records.filter((r) => directLinks.includes(r.links[0].href));
    else if (contact) scope = records.filter((r) => r.kind === 'email' || r.kind === 'phone');
    else if (!named.length && !followUp) {
      const employer = query.match(/\bworks? (?:at|for) (.+)$/);
      if (/\bcurrent employer\b/.test(expanded)) scope = records.filter((r) => r.kind === 'work' && r.headings.has('current'));
      else if (employer && !/\b(where|which|what)\b/.test(query)) {
        const employers = data.roles.filter((r) => terms(employer[1]).every((word) => terms(r.company).includes(word)));
        scope = records.filter((r) => r.kind === 'work' && employers.some((role) => r.title.endsWith(' at ' + role.company)));
      } else if (/\bwork history employer\b/.test(expanded)) scope = records.filter((r) => r.kind === 'work');
      else if (/\babout profile\b/.test(expanded)) scope = records.filter((r) => r.kind === 'profile');
      else if (isProject) scope = records.filter((r) => r.kind === 'project');
      else if (topic) {
        scope = records.filter((r) => r.kind === topic);
        if (topic === 'education' && /\b(highest|degree)\b/.test(query)) {
          const degrees = scope.filter((r) => /\b(?:bachelor|master|doctor|phd)/i.test(r.title));
          if (degrees.length) scope = degrees;
        }
      } else scope = records.filter((r) => r.kind !== 'interests');
    }
    if ((isProject || named.length) && quick.unanswered) {
      const groups = requestedStack(query);
      if (groups.length) scope = scope.filter((r) => groups.some((group) => group.every((word) => r.counts.has(word))));
    }
    const ranked = scope.map((record) => {
      let score = 0;
      for (const word of keys) {
        const tf = record.counts.get(word);
        if (!tf) continue;
        const df = documentFrequency.get(word);
        const idf = Math.log(1 + (records.length - df + 0.5) / (df + 0.5));
        score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * record.length / averageLength));
        if (record.headings.has(word)) score += idf * 0.7;
      }
      if (score > 0 && record.kind === 'project' && (isProject || keys.includes('experience'))) score *= 1.8;
      if (score > 0 && isProject && record.kind !== 'project') score *= 0.35;
      if (topic && record.kind === topic) score += 1;
      if (record.links[0].href === preferred && (score || narrow || record.kind === 'profile')) score += 4;
      if ((narrow && directLinks.includes(record.links[0].href)) || contact) score += 20;
      if (usefulHint && quick.text.includes(record.title) && score > 0) score += 4;
      if (named.length || (followUp && context.includes(record.id))) score += 12;
      return { record, score };
    }).sort((a, b) => b.score - a.score || a.record.id - b.record.id);
    const qualifiers = keys.filter((word) => /^(salary|budget|birthday|birth|price|revenue|deadline)$/.test(word));
    const top = ranked[0]?.score || 0;
    for (const { record, score } of ranked) {
      if (evidence.length >= 3 || !score || score < top * 0.48) break;
      if (qualifiers.some((word) => !record.counts.has(word))) continue;
      const item = passage(record, keys, query, singlish);
      if (evidence[0]?.id === null && !projectLinks.some((l) => l.href === item.links[0]?.href)) continue;
      evidence.push(item);
    }
    const canRewrite = !evidence.length && !qualifiers.length && scope.length > 0 && !searchPhrase &&
      /\b(he|him|his|you|your|oya\w*|eyage|mage|portfolio)\b/.test(query);
    const technologies = unique(data.projects.flatMap((p) => p.tech)).filter((tech) =>
      (' ' + query + ' ').includes(' ' + language.normalize(tech) + ' '));
    if (singlish && technologies.length) {
      for (const item of evidence) {
        const project = data.projects.find((p) => p.href === item.links[0].href);
        const used = project?.tech.filter((tech) => technologies.includes(tech));
        if (used?.length && item.id !== null) {
          const fact = used.join(', ') + ' use karala thiyenawa.';
          const detail = project.challenge || item.highlight;
          item.text = (used.join(', ') + ' work: ' + detail + ' ' + (project.impact || '') + '. ' + item.text).slice(0, 950);
          item.highlight = fact + ' ' + (project.impact || detail);
        }
      }
    }
    const mustMention = technologies.map((tech) => [tech]);
    const first = evidence[0];
    if (count && first?.members?.length) mustMention.push([String(first.members.length)]);
    const direct = first && records[first.id];
    const current = direct?.kind === 'work' && scope.length === 1 && direct.headings.has('current') &&
      data.roles.find((r) => !r.endDate || /^present$/i.test(r.endDate));
    const asksStart = current && /\b(since|start\w*|when|kawada\w*|idan|indala)\b/.test(query);
    for (const item of evidence) {
      if (records[item.id]?.kind === 'email' && (narrow || contact)) mustMention.push([data.contact.email]);
      if (records[item.id]?.kind === 'phone' && (narrow || contact)) mustMention.push([data.contact.phone]);
    }
    if (current) mustMention.push([asksStart && current.startDate ? current.startDate : current.company.split(' ')[0]]);
    if (direct?.kind === 'project' && /\b(technolog\w*|stack|frameworks?|tools?)\b/.test(query)) {
      const project = data.projects.find((p) => p.href === first.links[0].href);
      if (project?.tech.length) mustMention.push(project.tech);
    }
    if (named.length > 1) for (const item of named) mustMention.push([item.title, ...item.aliases]);
    let reading = '';
    if (singlish) {
      if (narrow || contact) reading = 'Give the requested ' + evidence.map((e) => e.title).join(' and ') + '.';
      else if (asksStart) reading = 'When did he start his current role?';
      else if (current && /\b(kohe\w*|employer|company|role|job)\b/.test(query)) reading = 'Where does he work now and what is his job title?';
      else if (technologies.length && (/\bexperience\b/.test(expanded) || isProject)) {
        reading = 'Which projects used ' + technologies.join(' and ') + ', and how did he use it?';
      } else if (named.length > 1 && /\bcompare\b/.test(expanded)) reading = 'Explain the difference between the named projects.';
    }
    let localText = '';
    if (singlish && scope.length === 1 && direct?.kind === 'email') localText = data.contact.email;
    if (singlish && current && reading) localText = asksStart && current.startDate ?
      current.company + ' eke ' + current.jobTitle + ' widihata ' + current.startDate + ' idan wada karanawa.' : first.localText;
    const prose = reasons && !count && !narrow && !contact && evidence.length > 0 && !first?.members;
    return { question, singlish, reading, searchPhrase, evidence, quick, canRewrite, mustMention, localText, prose, name: data.name };
  }

  function noAnswer(turn) {
    return { text: turn.singlish ? 'E wistharaya portfolio eke sandahan wela ne.' : 'I couldn’t find that information in the portfolio.', links: [], ids: [] };
  }

  function fromSources(turn) {
    if (turn.quick.social) return turn.quick;
    // A model-suggested search topic alone cannot establish that a source answers the question.
    if (!turn.evidence.length || (turn.searchPhrase && turn.quick.unanswered)) return noAnswer(turn);
    const [first] = turn.evidence;
    if (turn.localText) return { text: turn.localText, links: first.links, ids: [first.id] };
    const projects = turn.evidence.filter((r) => r.id !== null && r.links[0].href.startsWith('projects/'));
    if (projects.length > 1 && first.id !== null) {
      return { text: projects.map((r) => r.title + ' — ' + r.highlight).join('\n'),
        links: distinctLinks(projects.flatMap((r) => r.links)), ids: projects.map((r) => r.id) };
    }
    if (!turn.quick.unanswered && turn.quick.links.some((l) => turn.evidence.some((e) => e.links.some((s) => s.href === l.href)))) {
      return { ...turn.quick, ids: turn.evidence.filter((e) => e.id !== null).map((e) => e.id) };
    }
    return { text: first.text, links: first.links, ids: first.id === null ? [] : [first.id] };
  }

  const cleanInput = (value) => String(value).replace(/<\|[^>]*\|>|<\/?think>/gi, ' ').trim();
  function searchPrompt(question) {
    const menu = topics.map(([label, meaning], i) => String.fromCharCode(65 + i) + '. ' + label + ' — ' + meaning).join('\n');
    return '<|im_start|>system\nChoose the one portfolio topic that best matches the visitor’s question. Reply with its letter.' +
      '<|im_end|>\n<|im_start|>user\n' + menu + '\nQuestion: ' + cleanInput(question) +
      '\nWhich topic answers this question? /no_think<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n';
  }
  function prompt(turn) {
    const rules = 'Answer the visitor using only the numbered portfolio records about ' + turn.name + '. ' +
      'Give a specific answer in one or two short sentences. Copy contact details, names and numbers exactly. ' +
      (turn.prose ? 'Write in plain English. End with the numbers of the records you used in square brackets. If the answer is unavailable, say Unknown.' :
        'Reply in JSON with a string named answer and an array of supporting record numbers named sources. If the records do not answer the question, leave the answer empty.');
    const records = turn.evidence.map((record, i) => (i + 1) + '. ' + cleanInput(record.title) + ' — ' + cleanInput(record.text)).join('\n');
    return '<|im_start|>system\n' + rules + '<|im_end|>\n<|im_start|>user\nRecords:\n' + records +
      (turn.reading ? '\nVisitor wording: ' + cleanInput(turn.question) : '') + (turn.searchPhrase ? '\nSearch topic: ' + cleanInput(turn.searchPhrase) : '') +
      '\nQuestion: ' + cleanInput(turn.reading || turn.question) +
      ' /no_think<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n';
  }

  function resolve(turn, raw) {
    let output;
    try { output = JSON.parse(raw); } catch {
      if (!turn.prose) return null;
      const refs = [];
      const answer = raw.replace(/\[(?:(?:records?|sources?)\s*:?\s*)?(\d+(?:\s*,\s*\d+)*)\]/gi, (_, group) => {
        refs.push(...group.split(',').map(Number));
        return '';
      }).replace(/(?:^|\s+)(?:(?:used|supporting|cited)\s+)?(?:records?|sources?|citations?)(?:\s+used)?\s*:\s*[.,\s]*$/i, '')
        .replace(/[ \t]{2,}/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\s+([.,!?])/g, '$1').trim();
      output = { answer, sources: refs };
    }
    if (!output || typeof output.answer !== 'string') return null;
    const refs = output.sources ?? [];
    if (!Array.isArray(refs)) return null;
    if ((!output.answer.trim() || /^(?:no answer|unknown|not specified)[.!]?$/i.test(output.answer.trim())) && !refs.length) {
      return !turn.quick.unanswered || turn.mustMention.length ? null : noAnswer(turn);
    }
    const ids = unique(refs.map((value) => typeof value === 'string' && /^[1-4]$/.test(value) ? Number(value) : value));
    if (ids.some((i) => !Number.isInteger(i) || i < 1 || i > turn.evidence.length)) return null;
    const text = output.answer.trim();
    if (!text || text.length > 1100 || /https?:|www\.|mailto:|<[^>]+>|\]\(/i.test(text)) return null;
    const normalized = ' ' + language.normalize(text) + ' ';
    const anchor = (value) => normalized.includes(' ' + language.normalize(value) + ' ');
    if (turn.mustMention.some((options) => !options.some(anchor))) return null;
    const tokens = unique(terms(text));
    // Small models sometimes omit a source number. Attribute explicit names and verbatim facts
    // to the retrieved passages. An unresolvable reference can never become a link.
    const cited = turn.evidence.filter((r, i) => {
      if (ids.includes(i + 1) || [r.title, ...(r.aliases || [])].some(anchor)) return true;
      if (ids.length) return false;
      const words = new Set(terms(r.title + ' ' + r.text));
      const overlap = tokens.filter((word) => words.has(word)).length;
      return tokens.length > 0 && overlap >= Math.min(3, tokens.length) && overlap / tokens.length >= 0.65;
    });
    if (!cited.length) return null;
    const proof = cited.map((r) => r.title + ' ' + r.text).join(' ').toLowerCase();
    const identifiers = (content) => content.toLowerCase().match(/[\w.+-]+@[\w.-]+\.[a-z]+|\+?\d+(?:[.,:/-]\d+)*\+?|\b[\w-]+\.(?:com|org|net|io|lk)\b/g) || [];
    const supported = new Set(identifiers(proof));
    if (identifiers(text).some((value) => !supported.has(value))) return null;
    const proofWords = new Set(terms(proof));
    const overlap = tokens.filter((word) => proofWords.has(word)).length;
    if (!tokens.length || overlap < Math.min(2, tokens.length) || overlap / tokens.length < 0.4) return null;
    const listing = turn.evidence[0]?.members && turn.evidence[0];
    return { text: turn.localText || text, links: listing ? listing.links : distinctLinks(cited.flatMap((r) => r.links)),
      ids: listing ? listing.members : unique(cited.flatMap((r) => r.members || [r.id])) };
  }

  window.PortfolioRag = { buildIndex, retrieve, prompt, searchTopics, searchPrompt, resolve, fromSources, noAnswer };
})();
