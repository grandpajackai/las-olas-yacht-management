(() => {
  'use strict';

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

  function setupStickyHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      header.classList.toggle('is-scrolled', window.scrollY > 80);
    };
    window.addEventListener('scroll', () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  function setupMenu() {
    const toggle = document.getElementById('menu-toggle');
    const menu = document.getElementById('mobile-menu');
    if (!toggle || !menu) return;

    const mobile = window.matchMedia('(max-width: 900px)');
    const background = Array.from(document.querySelectorAll('main, .footer'));
    const previousInert = new Map();
    const closedLabel = toggle.getAttribute('aria-label') || 'Open navigation menu';
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    let open = false;

    const focusable = () => [toggle, ...menu.querySelectorAll(focusableSelector)].filter(element => element.getClientRects().length > 0 && !element.hidden);

    function setOpen(next, restoreFocus = true) {
      open = next && mobile.matches;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation menu' : closedLabel);
      menu.classList.toggle('open', open);
      menu.setAttribute('aria-hidden', String(!open));
      menu.inert = !open;
      document.body.classList.toggle('menu-open', open);

      if (open) {
        background.forEach(element => {
          if (!previousInert.has(element)) previousInert.set(element, element.inert);
          element.inert = true;
        });
        const firstLink = menu.querySelector(focusableSelector);
        if (firstLink) firstLink.focus({ preventScroll: true });
      } else {
        previousInert.forEach((value, element) => { element.inert = value; });
        previousInert.clear();
        if (restoreFocus) toggle.focus({ preventScroll: true });
      }
    }

    setOpen(false, false);
    toggle.addEventListener('click', () => setOpen(!open));
    menu.addEventListener('click', event => {
      if (event.target.closest('a[href]')) setOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (!open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      } else if (event.key === 'Tab') {
        const targets = focusable();
        const first = targets[0];
        const last = targets[targets.length - 1];
        if (!first) return;
        if (event.shiftKey && (document.activeElement === first || !targets.includes(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !targets.includes(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    document.addEventListener('focusin', event => {
      if (open && event.target !== toggle && !menu.contains(event.target)) {
        const target = focusable()[1] || toggle;
        target.focus({ preventScroll: true });
      }
    });
    mobile.addEventListener('change', () => {
      if (!mobile.matches && open) setOpen(false, false);
    });
  }

  function setupProgramTabs() {
    document.querySelectorAll('.program-tabs').forEach((tablist, groupIndex) => {
      const tabs = Array.from(tablist.querySelectorAll('.program-tab'));
      if (!tabs.length) return;
      tablist.setAttribute('role', 'tablist');

      function activate(tab, focus = false) {
        tabs.forEach((item, index) => {
          const selected = item === tab;
          const panelId = item.getAttribute('aria-controls') || `program-${item.dataset.program}`;
          const panel = document.getElementById(panelId);
          item.id ||= `program-tab-${groupIndex}-${index}`;
          item.setAttribute('role', 'tab');
          item.setAttribute('aria-controls', panelId);
          item.setAttribute('aria-selected', String(selected));
          item.tabIndex = selected ? 0 : -1;
          if (panel) {
            panel.hidden = !selected;
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', item.id);
            panel.tabIndex = 0;
          }
        });
        if (focus) tab.focus();
      }

      activate(tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => activate(tab));
        tab.addEventListener('keydown', event => {
          let next;
          if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
          else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = tabs.length - 1;
          if (next !== undefined) {
            event.preventDefault();
            activate(tabs[next], true);
          }
        });
      });
    });
  }

  function setupJourney() {
    const journey = document.querySelector('.journey');
    if (!journey) return;
    const stage = journey.querySelector('.journey-stage');
    const boat = journey.querySelector('.journey-boat');
    const wake = journey.querySelector('.boat-wake');
    const progressBar = journey.querySelector('.journey-progress span');
    const description = document.getElementById('journey-description');
    const steps = Array.from(journey.querySelectorAll('.journey-step'));
    if (!stage || !boat || !steps.length) return;

    const descriptions = [
      'Routine checks, thoughtful upkeep, and a clear picture of your vessel’s condition.',
      'Maintenance, crew, and the finer details coordinated around your plans.',
      'A considered handover, with the details organized for your next day on the water.'
    ];
    let sectionTop = 0;
    let scrollDistance = 1;
    let boatHeight = 390;
    let frame = 0;
    let selectedStep = -1;
    let pendingTarget = null;

    if (description) description.setAttribute('aria-live', 'polite');

    function selectStep(index) {
      index = clamp(index, 0, descriptions.length - 1);
      if (index === selectedStep) return;
      selectedStep = index;
      steps.forEach((step, position) => {
        const active = Number(step.dataset.step ?? position) === index;
        step.classList.toggle('active', active);
        step.setAttribute('aria-pressed', String(active));
      });
      if (description) description.textContent = descriptions[index];
    }

    function measure() {
      sectionTop = journey.getBoundingClientRect().top + window.scrollY;
      scrollDistance = Math.max(1, journey.offsetHeight - stage.offsetHeight);
      boatHeight = boat.offsetHeight;
      schedule();
    }

    function render() {
      frame = 0;
      if (motionPreference.matches) {
        boat.style.removeProperty('transform');
        if (wake) wake.style.removeProperty('transform');
        if (progressBar) progressBar.style.width = `${Math.max(0, selectedStep) * 50}%`;
        return;
      }

      const progress = clamp((window.scrollY - sectionTop) / scrollDistance, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const x = -65 * Math.sin(progress * Math.PI * 0.8);
      const y = window.innerWidth <= 520 ? 30 - 40 * eased : window.innerWidth <= 800 ? 50 - 130 * eased : 90 - 210 * eased;
      const angle = 17 - 30 * progress;
      const translation = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      boat.style.transform = `translate(-50%, -50%) ${translation} rotate(${angle.toFixed(2)}deg)`;
      if (wake) wake.style.transform = `translate(-50%, 0) ${translation} rotate(${angle.toFixed(2)}deg) translateY(${(boatHeight * 0.46).toFixed(2)}px)`;
      if (progressBar) progressBar.style.width = `${(progress * 100).toFixed(2)}%`;

      if (pendingTarget && (Math.abs(window.scrollY - pendingTarget.top) < 3 || performance.now() > pendingTarget.expires)) pendingTarget = null;
      if (!pendingTarget) selectStep(Math.round(progress * 2));
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(render);
    }

    steps.forEach((step, position) => {
      step.addEventListener('click', () => {
        const index = clamp(Number(step.dataset.step ?? position), 0, 2);
        selectStep(index);
        if (motionPreference.matches) {
          schedule();
          return;
        }
        const top = sectionTop + scrollDistance * index / 2;
        pendingTarget = { top, expires: performance.now() + 1800 };
        window.scrollTo({ top, behavior: 'smooth' });
        schedule();
      });
    });
    const cancelPending = () => { pendingTarget = null; };
    window.addEventListener('wheel', cancelPending, { passive: true });
    window.addEventListener('touchstart', cancelPending, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    motionPreference.addEventListener('change', () => {
      pendingTarget = null;
      measure();
    });
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(journey);
    if (boat instanceof HTMLImageElement && !boat.complete) boat.addEventListener('load', measure, { once: true });
    selectStep(0);
    measure();
  }

  function setupReveals() {
    const elements = Array.from(document.querySelectorAll('.reveal'));
    if (!elements.length || motionPreference.matches || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -25px 0px' });
    document.documentElement.classList.add('js-motion');
    elements.forEach(element => observer.observe(element));
    motionPreference.addEventListener('change', event => {
      if (event.matches) {
        observer.disconnect();
        document.documentElement.classList.remove('js-motion');
        elements.forEach(element => element.classList.add('visible'));
      }
    });
  }

  function setupInquiry() {
    document.querySelectorAll('form.inquiry-form').forEach(bindInquiryForm);
  }

  function bindInquiryForm(form) {
    const result = form.querySelector('.form-result');
    const download = form.querySelector('[data-inquiry-download]');
    const copy = form.querySelector('[data-inquiry-copy]');
    const submit = form.querySelector('button[type="submit"]');
    let brief = '';
    let downloadUrl = '';
    let copyStatus;

    const normalize = value => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
    const interestBoxes = Array.from(form.querySelectorAll('input[name="interest"]'));
    const requestedInterest = new URLSearchParams(window.location.search).get('interest');
    if (requestedInterest) {
      const requested = normalize(requestedInterest);
      interestBoxes.forEach(box => {
        if (normalize(box.value) === requested) box.checked = true;
      });
    }
    const requiredText = ['name', 'vessel'].map(name => form.elements.namedItem(name)).filter(field => field instanceof HTMLInputElement);
    requiredText.forEach(field => field.addEventListener('input', () => field.setCustomValidity('')));

    function interestOk() {
      return interestBoxes.some(box => box.checked);
    }
    function setInterestValidity() {
      if (!interestBoxes.length) return;
      interestBoxes[0].setCustomValidity(interestOk() ? '' : 'Select at least one.');
    }
    interestBoxes.forEach(box => box.addEventListener('change', setInterestValidity));

    function fieldValue(name) {
      const field = form.elements.namedItem(name);
      if (!field) return 'Not provided';
      if (typeof RadioNodeList !== 'undefined' && field instanceof RadioNodeList) {
        const chosen = Array.from(field).filter(item => item.checked).map(item => String(item.value || '').trim()).filter(Boolean);
        return chosen.length ? chosen.join(', ') : 'Not provided';
      }
      if (field instanceof HTMLInputElement && field.type === 'checkbox') {
        return field.checked ? field.value.trim() : 'Not provided';
      }
      const value = String(field.value || '').trim();
      if (!value) return 'Not provided';
      if (field instanceof HTMLSelectElement) return (field.selectedOptions[0]?.textContent || value).trim();
      return value;
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      requiredText.forEach(field => {
        field.setCustomValidity(field.value.trim() ? '' : 'Please enter this information.');
      });
      setInterestValidity();
      if (!form.reportValidity()) return;
      const fields = [
        ['Name', 'name'], ['Email', 'email'], ['Phone', 'phone'],
        ['Vessel', 'vessel'], ['Vessel length', 'length'], ['Home berth', 'location'],
        ['Package', 'package'], ['Monthly estimate', 'estimate'],
        ['Interested in', 'interest'], ['Preferred timing', 'timing']
      ].filter(([, name]) => form.elements.namedItem(name));
      const lines = [
        'LAS OLAS YACHT MANAGEMENT', 'INQUIRY BRIEF', '',
        `Prepared: ${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}`,
        'This preview doesn’t send yet. No inquiry has been sent.', '',
        ...fields.map(([label, name]) => `${label}: ${fieldValue(name)}`),
        '', 'Message:', fieldValue('message'), ''
      ];
      if (form.elements.namedItem('estimate')) {
        lines.push('Budgetary estimate, not a final quote. We’ll call you, send a proposal, and you sign when ready.', '');
      }
      brief = lines.join('\n');

      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = URL.createObjectURL(new Blob([brief], { type: 'text/plain;charset=utf-8' }));
      if (download instanceof HTMLAnchorElement) {
        download.href = downloadUrl;
        download.download = 'las-olas-yacht-inquiry.txt';
      }
      if (copyStatus) copyStatus.textContent = '';
      if (result) {
        result.hidden = false;
        result.tabIndex = -1;
        result.focus({ preventScroll: true });
        result.scrollIntoView({ behavior: motionPreference.matches ? 'auto' : 'smooth', block: 'nearest' });
      }
    });

    if (download && !(download instanceof HTMLAnchorElement)) {
      download.addEventListener('click', event => {
        event.preventDefault();
        if (!downloadUrl) return;
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = 'las-olas-yacht-inquiry.txt';
        document.body.appendChild(link);
        link.click();
        link.remove();
      });
    }

    function fallbackCopy() {
      const temporary = document.createElement('textarea');
      temporary.value = brief;
      temporary.setAttribute('readonly', '');
      temporary.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(temporary);
      temporary.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (_) { /* The download remains available. */ }
      temporary.remove();
      copy?.focus({ preventScroll: true });
      return copied;
    }

    if (copy) {
      copy.addEventListener('click', async event => {
        event.preventDefault();
        if (!brief) return;
        let copied = false;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(brief);
            copied = true;
          } else copied = fallbackCopy();
        } catch (_) { copied = fallbackCopy(); }
        if (!copyStatus) {
          copyStatus = document.createElement('p');
          copyStatus.setAttribute('role', 'status');
          copyStatus.setAttribute('aria-live', 'polite');
          (result || copy.parentElement).appendChild(copyStatus);
        }
        copyStatus.textContent = copied ? 'Brief copied to your clipboard.' : 'Copy is unavailable in this browser. Use Download brief to save your inquiry.';
      });
    }
    if (submit instanceof HTMLButtonElement) submit.disabled = false;
  }

  function setupEstimate() {
    const app = document.getElementById('estimate-app');
    const engine = globalThis.LasOlasPricing;
    const dataNode = document.getElementById('pricing-data');
    if (!app || !engine || !dataNode) return;

    let pricing;
    try { pricing = JSON.parse(dataNode.textContent || ''); }
    catch (error) { return; }

    const { quote, formatUSD, parseLength, formatFeet } = engine;
    const nameInput = document.getElementById('vessel-name');
    const lengthInput = document.getElementById('vessel-length');
    const heading = document.getElementById('estimate-heading');
    const total = document.getElementById('estimate-total');
    const message = document.getElementById('estimate-message');
    const bracketEl = document.getElementById('estimate-bracket');
    const hours = document.getElementById('estimate-hours');
    const unit = document.getElementById('estimate-unit');
    const linesEl = document.getElementById('estimate-lines');
    const live = document.getElementById('estimate-live');
    const summaryBox = document.getElementById('estimate-summary');
    const downloadBtn = document.getElementById('download-estimate');
    const copyBtn = document.getElementById('copy-estimate');
    const copyStatus = document.getElementById('estimate-copy-status');
    const hint = document.getElementById('drop-hint');
    const drop = document.getElementById('estimate-drop');
    const selectedBox = document.getElementById('estimate-selected');
    const availableBox = document.getElementById('estimate-available');
    const dockName = app.querySelector('[data-dock-name]');
    const dockTotal = app.querySelector('[data-dock-total]');
    if (!nameInput || !lengthInput || !total || !drop || !selectedBox || !availableBox) return;

    const dock = app.querySelector('.estimate-dock');
    const header = document.querySelector('.site-header');
    function syncEstimateChrome() {
      const headerHeight = header ? Math.ceil(header.getBoundingClientRect().height) : 96;
      const dockVisible = dock && getComputedStyle(dock).display !== 'none' && dock.getBoundingClientRect().height > 0;
      const dockHeight = dockVisible ? Math.ceil(dock.getBoundingClientRect().height) : 0;
      document.documentElement.style.setProperty('--site-header-clearance', (headerHeight + 24) + 'px');
      document.documentElement.style.setProperty('--estimate-dock-space', dockHeight + 'px');
    }
    syncEstimateChrome();
    window.addEventListener('resize', syncEstimateChrome);
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(syncEstimateChrome);
      if (header) observer.observe(header);
      if (dock) observer.observe(dock);
    }

    const qty = new Map((pricing.addons || []).map(addon => [addon.id, 0]));

    function cleanName(raw) {
      return String(raw || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    }

    function maxFor(addon) {
      if (Number.isInteger(addon.maxQuantity)) return addon.maxQuantity;
      const fallback = pricing.addonDefaults && pricing.addonDefaults.maxQuantity;
      return Number.isInteger(fallback) ? fallback : 8;
    }

    function selections() {
      return (pricing.addons || []).map(addon => ({ id: addon.id, quantity: qty.get(addon.id) || 0 }));
    }

    function current() {
      return { name: cleanName(nameInput.value), result: quote(pricing, lengthInput.value, selections()) };
    }

    function addonCents(result) {
      return (result.lines || []).reduce((sum, line) => sum + (line.demoCents || 0), 0);
    }

    function summaryText(name, result) {
      const lines = [
        'LAS OLAS YACHT MANAGEMENT',
        'VESSEL ESTIMATE',
        'Prepared in this browser. Nothing has been sent.',
        '',
        'Vessel: ' + (name || 'Not named'),
        'Length: ' + (result.lengthLabel || 'Not entered'),
        'Program: ' + ((pricing.program && pricing.program.name) || 'Basic management')
      ];
      if (result.kind === 'priced') {
        const extras = addonCents(result);
        lines.push(
          'Package: ' + result.bracketLabel,
          'Rate: ' + formatUSD(result.rateCentsPerFoot) + ' per ft',
          'Program fee: ' + formatUSD(result.programCents) + ' per month',
          'System-check hours: ' + result.hours + ' per month' + (result.hoursStatus === 'placeholder' ? ' (draft)' : ''),
          'Two washdowns a month',
          'A visit report sent to the owner after each visit, in the app',
          'Budgetary estimate, not a final quote. We will call you, send a proposal, and you sign when ready.'
        );
        if (result.lines.length) {
          lines.push('', 'Add-ons, per visit (draft prices):');
          result.lines.forEach(line => {
            lines.push(line.name + ' × ' + line.quantity + ': ' + formatUSD(line.demoCents));
          });
          lines.push('Add-ons together: ' + formatUSD(extras));
          lines.push('This visit: ' + formatUSD(result.programCents + extras));
          lines.push('The program fee is the monthly number. This visit adds the selected extras once.');
        }
      } else if (result.kind === 'custom') {
        lines.push('Result: Custom quote', result.message);
        if (result.lines.length) {
          lines.push('', 'Add-ons noted, not priced into a total:');
          result.lines.forEach(line => lines.push(line.name + ' × ' + line.quantity));
        }
      } else {
        lines.push('Result: ' + result.message);
      }
      lines.push('', 'Working figures for this conversation.');
      return lines.join('\n');
    }

    function placeCards() {
      let any = false;
      (pricing.addons || []).forEach(addon => {
        const card = app.querySelector('.addon-card[data-addon-id="' + CSS.escape(addon.id) + '"]');
        if (!card) return;
        const quantity = qty.get(addon.id) || 0;
        if (quantity > 0) any = true;
        const parent = quantity > 0 ? selectedBox : availableBox;
        if (card.parentElement !== parent) parent.appendChild(card);
        card.classList.toggle('is-selected', quantity > 0);
        const qtyNode = card.querySelector('[data-qty]');
        if (qtyNode) qtyNode.textContent = String(quantity);
        const minus = card.querySelector('.addon-minus');
        const plus = card.querySelector('.addon-plus');
        const maximum = maxFor(addon);
        if (minus) minus.disabled = quantity === 0;
        if (plus) plus.disabled = quantity >= maximum;
      });
      if (hint) hint.hidden = any;
    }

    function render() {
      const state = current();
      const result = state.result;
      const name = state.name;
      const extras = addonCents(result);
      const visitCents = result.kind === 'priced' ? result.programCents + extras : null;
      if (heading) heading.textContent = name ? 'Estimate for ' + name : 'Monthly total';
      total.dataset.estimateKind = result.kind;
      if (result.kind === 'priced') {
        total.textContent = formatUSD(result.programCents);
        total.classList.remove('is-words');
      } else {
        total.textContent = result.kind === 'custom' ? 'Custom quote' : (result.kind === 'invalid' ? 'Check the length' : 'Add a length');
        total.classList.add('is-words');
      }
      if (message) message.textContent = result.kind === 'priced' ? '' : (result.message || '');
      if (bracketEl) bracketEl.textContent = (result.kind === 'priced' || result.kind === 'custom') ? (result.bracketLabel || '') : '';
      const period = document.getElementById('estimate-period');
      if (period) period.textContent = result.kind === 'priced' ? 'per month' : '';
      if (unit) unit.textContent = result.kind === 'priced' ? formatUSD(result.rateCentsPerFoot) + ' per ft' : '';
      const yourPackage = document.getElementById('your-package');
      const includes = document.getElementById('package-includes');
      const chip = document.getElementById('package-chip');
      if (yourPackage) {
        const selected = result.kind === 'priced';
        const custom = result.kind === 'custom';
        yourPackage.hidden = !(selected || custom);
        yourPackage.dataset.bracketId = selected ? (result.bracketId || '') : '';
        yourPackage.classList.toggle('is-current', selected);
        if (chip) chip.textContent = selected ? 'Your package' : 'Custom quote';
        if (includes) includes.hidden = !selected;
      }
      if (hours) {
        if (result.kind === 'priced') hours.textContent = result.hours + ' system-check hours a month';
        else hours.textContent = '';
      }
      const hoursDraft = document.getElementById('estimate-hours-draft');
      if (hoursDraft) hoursDraft.hidden = !(result.kind === 'priced' && result.hoursStatus === 'placeholder');
      const addonLine = document.getElementById('estimate-addons');
      const visitLabel = document.getElementById('estimate-visit-label');
      const visit = document.getElementById('estimate-visit');
      const showVisit = result.kind === 'priced' && extras > 0;
      if (addonLine) {
        addonLine.hidden = !showVisit;
        addonLine.textContent = showVisit ? 'Add-ons, per visit ' + formatUSD(extras) : '';
      }
      if (visitLabel) visitLabel.hidden = !showVisit;
      if (visit) {
        visit.hidden = !showVisit;
        visit.textContent = showVisit ? formatUSD(visitCents) : '';
      }
      if (linesEl) {
        linesEl.replaceChildren();
        result.lines.forEach(line => {
          const item = document.createElement('li');
          item.textContent = result.kind === 'priced'
            ? line.name + ' × ' + line.quantity + ' — ' + formatUSD(line.demoCents) + ' per visit'
            : line.name + ' × ' + line.quantity + ' — noted, not added to a total';
          linesEl.appendChild(item);
        });
      }
      lengthInput.setAttribute('aria-invalid', result.kind === 'invalid' ? 'true' : 'false');
      const ready = result.kind === 'priced' || result.kind === 'custom';
      if (downloadBtn) downloadBtn.disabled = !ready;
      if (copyBtn) copyBtn.disabled = !ready;
      if (summaryBox) summaryBox.value = ready ? summaryText(name, result) : '';
      if (dockName && heading) dockName.textContent = heading.textContent;
      const dockVisit = app.querySelector('[data-dock-visit]');
      if (dockTotal) {
        dockTotal.textContent = total.textContent;
        dockTotal.classList.toggle('is-words', total.classList.contains('is-words'));
      }
      if (dockVisit) {
        if (result.kind === 'priced' && extras > 0) {
          dockVisit.hidden = false;
          dockVisit.textContent = 'This visit ' + formatUSD(result.programCents + extras);
        } else dockVisit.hidden = true;
      }
      if (live) {
        if (result.kind === 'priced') {
          live.textContent = (name ? 'Estimate for ' + name + '. ' : 'Monthly total. ') + 'Your package, ' + result.bracketLabel + '. ' + formatUSD(result.programCents) + ' per month. ' + formatUSD(result.rateCentsPerFoot) + ' per foot.' + (extras > 0 ? ' This visit ' + formatUSD(result.programCents + extras) + '.' : '') + (result.hoursStatus === 'placeholder' ? ' Hours are a draft.' : '');
        } else live.textContent = result.message || total.textContent;
      }
      syncInquiry(result);
      syncEstimateChrome();
      syncSlider();
    }

    function syncInquiry(result) {
      const form = document.getElementById('estimate-inquiry-form');
      if (!form) return;
      const lengthField = form.elements.namedItem('length');
      const packageField = form.elements.namedItem('package');
      const totalField = form.elements.namedItem('estimate');
      const recap = document.getElementById('inquiry-recap');
      if (lengthField instanceof HTMLInputElement && document.activeElement !== lengthField) lengthField.value = lengthInput.value;
      if (packageField instanceof HTMLInputElement) {
        if (result.kind === 'priced') packageField.value = result.bracketLabel + ' · ' + formatUSD(result.rateCentsPerFoot) + ' per ft';
        else if (result.kind === 'custom') packageField.value = 'Custom quote';
        else packageField.value = '';
      }
      if (totalField instanceof HTMLInputElement) {
        if (result.kind === 'priced') totalField.value = formatUSD(result.programCents) + ' per month';
        else if (result.kind === 'custom') totalField.value = 'Custom quote';
        else totalField.value = '';
      }
      if (recap) {
        if (result.kind === 'priced') recap.textContent = 'Your package · ' + result.bracketLabel + ' · ' + formatUSD(result.rateCentsPerFoot) + ' per ft · ' + formatUSD(result.programCents) + ' per month';
        else if (result.kind === 'custom') recap.textContent = 'Custom quote. Lengths under 20 ft or over 80 ft are quoted individually.';
        else recap.textContent = 'Add a length and the package appears here.';
      }
    }

    const slider = document.getElementById('vessel-length-slider');
    const readout = document.getElementById('length-readout');
    const sliderMin = slider ? Number(slider.min) : 15;
    const sliderMax = slider ? Number(slider.max) : 90;

    function syncSlider() {
      if (!slider) return;
      const parsed = parseLength(lengthInput.value);
      if (parsed.status === 'ok') {
        const feet = parsed.hundredths / 100;
        const clamped = Math.min(sliderMax, Math.max(sliderMin, Math.round(feet)));
        slider.value = String(clamped);
        slider.classList.remove('is-unset');
        slider.setAttribute('aria-valuenow', String(clamped));
        slider.setAttribute('aria-valuetext', formatFeet(parsed.hundredths).replace(' ft', ' feet'));
        if (readout) {
          readout.textContent = formatFeet(parsed.hundredths);
          readout.classList.remove('is-unset');
        }
        const fill = ((clamped - sliderMin) / (sliderMax - sliderMin)) * 100;
        slider.style.setProperty('--fill', fill + '%');
      } else {
        slider.classList.add('is-unset');
        slider.setAttribute('aria-valuetext', 'Length not set');
        slider.style.setProperty('--fill', '0%');
        if (readout) {
          readout.textContent = '—';
          readout.classList.add('is-unset');
        }
      }
    }

    if (slider) {
      slider.addEventListener('input', () => {
        lengthInput.value = slider.value;
        render();
      });
      slider.addEventListener('change', () => {
        lengthInput.value = slider.value;
        render();
      });
    }
    syncSlider();

    function bump(id, delta) {
      const addon = (pricing.addons || []).find(item => item.id === id);
      if (!addon) return;
      const maximum = maxFor(addon);
      const previous = qty.get(id) || 0;
      const next = Math.min(maximum, Math.max(0, previous + delta));
      if (next === previous) {
        if (delta > 0 && live) live.textContent = 'Eight is the most this draft will add for ' + addon.name + '.';
        return;
      }
      qty.set(id, next);
      placeCards();
      render();
      if (next > previous) {
        const card = app.querySelector('.addon-card[data-addon-id="' + CSS.escape(id) + '"]');
        if (card) card.scrollIntoView({ behavior: motionPreference.matches ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' });
      }
    }

    function beginPointerDrag(event, id, markDrag) {
      if (event.button !== undefined && event.button !== 0) return;
      const pointerId = event.pointerId;
      const startX = event.clientX;
      const startY = event.clientY;
      const threshold = event.pointerType === 'touch' ? 16 : 8;
      const target = event.currentTarget;
      const addon = (pricing.addons || []).find(item => item.id === id);
      let active = false;
      let ghost = null;
      target.setPointerCapture(pointerId);

      function pointInDrop(x, y) {
        const rect = drop.getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      }

      function move(moveEvent) {
        if (moveEvent.pointerId !== pointerId) return;
        const distance = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
        if (!active) {
          if (distance < threshold) return;
          active = true;
          markDrag();
          ghost = document.createElement('div');
          ghost.className = 'drag-ghost';
          ghost.textContent = addon ? addon.name : 'Add-on';
          document.body.appendChild(ghost);
          drop.classList.add('is-armed');
        }
        ghost.style.left = moveEvent.clientX + 'px';
        ghost.style.top = moveEvent.clientY + 'px';
        drop.classList.toggle('is-hot', pointInDrop(moveEvent.clientX, moveEvent.clientY));
      }

      function finish(endEvent) {
        if (endEvent.pointerId !== pointerId) return;
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', finish);
        target.removeEventListener('pointercancel', finish);
        if (active) {
          if (pointInDrop(endEvent.clientX, endEvent.clientY)) bump(id, 1);
          if (ghost) ghost.remove();
          drop.classList.remove('is-armed', 'is-hot');
        }
      }

      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', finish);
      target.addEventListener('pointercancel', finish);
    }

    app.querySelectorAll('.addon-card').forEach(card => {
      const id = card.dataset.addonId;
      const grip = card.querySelector('.addon-grip');
      const minus = card.querySelector('.addon-minus');
      const plus = card.querySelector('.addon-plus');
      let suppressClick = false;
      if (plus) plus.addEventListener('click', event => { event.stopPropagation(); bump(id, 1); });
      if (minus) minus.addEventListener('click', event => { event.stopPropagation(); bump(id, -1); });
      card.addEventListener('click', event => {
        if (suppressClick) { suppressClick = false; return; }
        if (event.target.closest('.addon-minus, .addon-plus, .addon-grip')) return;
        bump(id, 1);
      });
      if (grip) {
        grip.addEventListener('click', event => {
          event.stopPropagation();
          if (suppressClick) { suppressClick = false; return; }
          bump(id, 1);
        });
        grip.addEventListener('pointerdown', event => beginPointerDrag(event, id, () => { suppressClick = true; }));
      }
      card.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        if (event.target.closest('.addon-minus, .addon-plus, .addon-grip')) return;
        beginPointerDrag(event, id, () => { suppressClick = true; });
      });
    });

    nameInput.addEventListener('input', render);
    lengthInput.addEventListener('input', render);
    const inquiryLength = document.querySelector('#estimate-inquiry-form [name="length"]');
    if (inquiryLength) {
      inquiryLength.addEventListener('input', () => {
        lengthInput.value = inquiryLength.value;
        render();
      });
    }
    app.querySelectorAll('[data-try]').forEach(button => {
      button.addEventListener('click', () => {
        lengthInput.value = button.getAttribute('data-try') || '';
        lengthInput.focus();
        render();
      });
    });

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        const state = current();
        if (state.result.kind !== 'priced' && state.result.kind !== 'custom') return;
        const blobUrl = URL.createObjectURL(new Blob([summaryText(state.name, state.result)], { type: 'text/plain;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = blobUrl;
        anchor.download = 'las-olas-estimate.txt';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const state = current();
        if (state.result.kind !== 'priced' && state.result.kind !== 'custom') return;
        const text = summaryText(state.name, state.result);
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            copied = true;
          }
        } catch (error) { copied = false; }
        if (!copied) {
          const temporary = document.createElement('textarea');
          temporary.value = text;
          temporary.setAttribute('readonly', '');
          temporary.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.appendChild(temporary);
          temporary.select();
          try { copied = document.execCommand('copy'); } catch (error) { copied = false; }
          temporary.remove();
        }
        if (copyStatus) copyStatus.textContent = copied ? 'Estimate copied. Nothing was sent.' : 'Copy is unavailable. Use Download estimate.';
      });
    }

    placeCards();
    render();
  }

  function initialize() {
    setupStickyHeader();
    setupMenu();
    setupProgramTabs();
    setupJourney();
    setupReveals();
    setupInquiry();
    setupEstimate();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
