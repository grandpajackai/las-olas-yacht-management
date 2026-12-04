(() => {
  'use strict';

  const root = document.querySelector('.walk-board');
  if (!root) return;

  const KEY = 'las-olas-walkthrough-feedback-v1';
  const reactions = { love: 'Love it', change: 'Change', question: 'Question' };
  const steps = Array.from(root.querySelectorAll('.walk-step'));
  const statusNodes = Array.from(document.querySelectorAll('[data-walk-status]'));

  function readStore() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return {};
      const data = JSON.parse(raw);
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (error) {
      return {};
    }
  }

  function writeStore(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      return false;
    }
  }

  function setStatus(message) {
    statusNodes.forEach(node => { node.textContent = message; });
  }

  function collect() {
    return steps.map(step => {
      const checked = step.querySelector('input[type="radio"]:checked');
      const notes = step.querySelector('textarea');
      const title = step.querySelector('h2');
      const number = step.querySelector('.walk-num');
      const reaction = checked ? checked.value : '';
      return {
        id: step.dataset.step || '',
        number: number ? number.textContent.trim() : '',
        title: title ? title.textContent.trim() : '',
        reaction,
        reactionLabel: reactions[reaction] || '',
        notes: notes ? notes.value.trim() : ''
      };
    });
  }

  function persist(announce) {
    const saved = {};
    collect().forEach(step => {
      saved[step.id] = { reaction: step.reaction, notes: step.notes };
    });
    const ok = writeStore(saved);
    if (announce) setStatus(ok ? 'Saved in this browser. Nothing was sent.' : 'Could not save in this browser. You can still export.');
  }

  function restore() {
    const saved = readStore();
    steps.forEach(step => {
      const entry = saved[step.dataset.step];
      if (!entry || typeof entry !== 'object') return;
      if (reactions[entry.reaction]) {
        const input = step.querySelector(`input[value="${entry.reaction}"]`);
        if (input) input.checked = true;
      }
      const notes = step.querySelector('textarea');
      if (notes && typeof entry.notes === 'string') notes.value = entry.notes;
    });
  }

  function exportNotes() {
    const items = collect();
    const summary = items.map(step => {
      const reaction = step.reactionLabel || 'No reaction yet';
      return step.notes ? `${step.number} ${step.title} — ${reaction}\n${step.notes}` : `${step.number} ${step.title} — ${reaction}`;
    }).join('\n\n');
    const payload = {
      title: 'Las Olas meeting notes',
      note: 'Saved in this browser and downloaded to this device. Nothing was sent.',
      exportedAt: new Date().toISOString(),
      summary,
      steps: items
    };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'las-olas-meeting-notes.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Downloaded to this device. Nothing was sent.');
  }

  restore();

  steps.forEach(step => {
    step.addEventListener('change', event => {
      if (event.target.matches('input[type="radio"]')) persist(true);
    });
    const notes = step.querySelector('textarea');
    if (!notes) return;
    notes.addEventListener('input', () => persist(true));
  });

  window.addEventListener('pagehide', () => persist(false));

  document.querySelectorAll('[data-walk-export]').forEach(button => {
    button.addEventListener('click', exportNotes);
  });
})();
