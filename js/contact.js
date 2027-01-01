(function (window, document) {
  const sdkUrl = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
  let thankYouModal;

  function isConfigured(config) {
    return config.enabled === true && ['publicKey', 'serviceId', 'templateId'].every((key) =>
      config[key] && !String(config[key]).startsWith('YOUR_EMAILJS_'));
  }

  function loadClient() {
    if (window.emailjs?.send) return Promise.resolve(window.emailjs);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      function ready() {
        window.clearTimeout(timer);
        if (window.emailjs?.send) resolve(window.emailjs);
        else {
          script.remove();
          reject(new Error('EmailJS SDK could not load.'));
        }
      }
      const timer = window.setTimeout(ready, 8000);
      script.src = sdkUrl;
      script.onload = ready;
      script.onerror = ready;
      document.head.appendChild(script);
    });
  }

  function setStatus(form, message, state) {
    const status = form.querySelector('[data-contact-status]');
    status.textContent = message;
    status.dataset.state = state;
  }

  function openThankYouModal(button, title) {
    if (!thankYouModal) {
      thankYouModal = document.createElement('div');
      thankYouModal.className = 'message-modal';
      thankYouModal.setAttribute('role', 'dialog');
      thankYouModal.setAttribute('aria-modal', 'true');
      thankYouModal.setAttribute('aria-labelledby', 'contact-thank-you-title');
      thankYouModal.hidden = true;
      thankYouModal.innerHTML = `
        <div class="message-modal__backdrop" data-contact-modal-close></div>
        <div class="message-modal__panel">
          <h2 id="contact-thank-you-title">Message sent</h2>
          <p>Thank you for reaching out.</p>
          <button class="button button-primary" type="button" data-contact-modal-close>Done</button>
        </div>`;
      thankYouModal.addEventListener('click', (event) => {
        if (event.target.closest('[data-contact-modal-close]')) PortfolioDialog.close();
      });
      document.body.appendChild(thankYouModal);
    }
    thankYouModal.querySelector('h2').textContent = title;
    PortfolioDialog.open(thankYouModal, thankYouModal.querySelector('button'), button);
  }

  function openDraft(form, fields) {
    setStatus(form, 'Opening your email app with a draft. Send it there to complete your message.', 'info');
    const subject = encodeURIComponent(fields.subject);
    const body = encodeURIComponent(`Name: ${fields.name}\nEmail: ${fields.email}\n\n${fields.message}`);
    window.location.href = `mailto:${fields.toEmail}?subject=${subject}&body=${body}`;
  }

  function getFields(form, config) {
    const data = new FormData(form);
    return {
      name: String(data.get('name') || '').trim(),
      email: String(data.get('email') || '').trim(),
      message: String(data.get('message') || '').trim(),
      subject: String(data.get('subject') || '').trim() || 'Portfolio contact message',
      toEmail: config.fallbackEmail || form.dataset.fallbackEmail || ''
    };
  }

  function toTemplateParams(config, fields) {
    const map = config.templateParams || {};
    return {
      [map.name || 'from_name']: fields.name,
      [map.email || 'reply_to']: fields.email,
      [map.message || 'message']: fields.message,
      [map.subject || 'subject']: fields.subject,
      [map.toEmail || 'to_email']: fields.toEmail
    };
  }

  function getEmailOptions(config) {
    const options = { ...config.options, publicKey: config.publicKey };
    if (options.limitRate && !Number(options.limitRate.throttle)) delete options.limitRate;
    if (options.blockList && (!Array.isArray(options.blockList.list) || !options.blockList.watchVariable)) delete options.blockList;
    return options;
  }

  function init(config) {
    const form = document.querySelector('[data-contact-form]');
    if (!form) return;
    const button = form.querySelector('button[type="submit"]');
    const label = button.querySelector('[data-submit-label]') || button.firstChild;
    const submitLabel = label.textContent;
    const { subject, message } = form.elements;
    const drafts = {};
    let mode = 'contact';

    function setSending(sending) {
      for (const action of form.querySelectorAll('button')) action.disabled = sending;
      label.textContent = sending ? 'Sending…' : submitLabel;
    }

    function fillDraft() {
      const draft = drafts[mode];
      subject.value = draft?.subject ?? (mode === 'cv' ? form.dataset.cvSubject : subject.defaultValue);
      message.value = draft?.message ?? (mode === 'cv' ? form.dataset.cvMessage : message.defaultValue);
    }

    function syncMode() {
      const next = form.dataset.cvSubject && window.location.hash === '#request-cv' ? 'cv' : 'contact';
      if (next === mode) return;
      if (subject.value || message.value) drafts[mode] = { subject: subject.value, message: message.value };
      else delete drafts[mode];
      mode = next;
      fillDraft();
      if (!button.disabled) setStatus(form, '', '');
      if (mode === 'cv') {
        const nextField = [form.elements.name, form.elements.email].find((field) => !field.value.trim()) || subject;
        nextField.focus({ preventScroll: true });
      }
    }

    form.addEventListener('reset', () => {
      delete drafts[mode];
      if (!button.disabled) {
        setStatus(form, 'Form cleared.', 'info');
        form.elements.name.focus();
      }
    });

    // A second Request CV click on the same fragment does not fire hashchange.
    document.addEventListener('click', (event) => {
      if (mode !== 'cv' || subject.value || message.value || event.defaultPrevented ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.target.closest('a[href="#request-cv"]')) {
        fillDraft();
        setStatus(form, '', '');
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      const fields = getFields(form, config);
      if (!fields.name || !fields.email || !fields.message) {
        setStatus(form, 'Please complete all required fields.', 'error');
        return;
      }
      if (!isConfigured(config)) {
        openDraft(form, fields);
        return;
      }

      const submittedMode = mode;
      setSending(true);
      setStatus(form, 'Sending your message…', 'loading');
      try {
        const client = await loadClient().catch(() => null);
        if (!client) {
          openDraft(form, fields);
          return;
        }
        const options = getEmailOptions(config);
        client.init(options);
        await client.send(config.serviceId, config.templateId, toTemplateParams(config, fields), options);
        if (mode === submittedMode) {
          const current = getFields(form, config);
          if (Object.keys(fields).every((key) => current[key] === fields[key])) {
            form.reset();
            fillDraft();
          }
        } else if (drafts[submittedMode]?.subject === fields.subject && drafts[submittedMode].message === fields.message) {
          delete drafts[submittedMode];
        }
        const title = submittedMode === 'cv' ? 'CV request sent' : 'Message sent';
        setStatus(form, title + '. Thank you for reaching out.', 'success');
        openThankYouModal(button, title);
      } catch {
        setStatus(form, 'Your message could not be sent. Please try again or use the email link.', 'error');
      } finally {
        setSending(false);
      }
    });
    form.hidden = false;
    window.addEventListener('hashchange', syncMode);
    syncMode();
  }

  window.PortfolioContact = { init };
})(window, document);
