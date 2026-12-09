import { formatCents } from './logic.js';
import { saveState } from './storage.js';

export function formatDate(createdAt) {
  if (!Number.isSafeInteger(createdAt) || createdAt <= 0) {
    return 'Date unknown';
  }

  const date = new Date(createdAt);

  if (Number.isNaN(date.getTime())) {
    return 'Date unknown';
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(createdAt) {
  if (!Number.isSafeInteger(createdAt) || createdAt <= 0) {
    return 'Date unknown';
  }

  const date = new Date(createdAt);

  if (Number.isNaN(date.getTime())) {
    return 'Date unknown';
  }

  return `${formatDate(createdAt)} · ${date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

export function formatAmountInput(cents) {
  const formatted = formatCents(cents);
  return formatted.startsWith('$') ? formatted.slice(1) : formatted;
}

export function setMessage(element, message) {
  if (!element) {
    return;
  }

  element.textContent = message;
  element.hidden = message === '';
}

export function announce(root, message) {
  const status = root && typeof root.getElementById === 'function'
    ? root.getElementById('app-status')
    : null;

  if (status) {
    status.textContent = message;
  }
}

export function persistState(state, storage, warningElement) {
  const saved = saveState(state, storage);

  if (warningElement) {
    warningElement.hidden = saved;
  }

  return saved;
}

export function openDialog(dialog) {
  if (!dialog) {
    return;
  }

  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) {
      dialog.showModal();
    }
    return;
  }

  dialog.setAttribute('open', '');
}

export function closeDialog(dialog) {
  if (!dialog) {
    return;
  }

  if (typeof dialog.close === 'function' && dialog.open) {
    dialog.close();
    return;
  }

  dialog.removeAttribute('open');
}
