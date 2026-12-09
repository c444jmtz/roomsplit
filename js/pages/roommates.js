import { calculateNetBalances, formatCents } from '../logic.js';
import { calculateExpenseDebts } from '../payments.js';
import { addRoommate } from '../state.js';
import { clearState, createEmptyState, loadState } from '../storage.js';
import { announce, persistState, setMessage } from '../ui.js';

function balanceLabel(balanceCents) {
  if (balanceCents > 0) {
    return `Is owed ${formatCents(balanceCents)}`;
  }

  if (balanceCents < 0) {
    return `Owes ${formatCents(Math.abs(balanceCents))}`;
  }

  return 'Settled up';
}

function balanceTone(balanceCents) {
  if (balanceCents > 0) return 'positive';
  if (balanceCents < 0) return 'negative';
  return 'neutral';
}

function initialFor(name) {
  return name.trim().slice(0, 1).toUpperCase() || '?';
}

function obligationText(debt, roommateName) {
  if (debt.from === roommateName) {
    return `Owes ${debt.to} ${formatCents(debt.outstandingCents)} for ${debt.description}`;
  }

  return `${debt.from} owes ${formatCents(debt.outstandingCents)} for ${debt.description}`;
}

export function initRoommatesPage({ root = document, storage } = {}) {
  const elements = {
    roommateForm: root.querySelector('#roommate-form'),
    roommateName: root.querySelector('#roommate-name'),
    roommateError: root.querySelector('#roommate-error'),
    roommateEmpty: root.querySelector('#roommate-empty'),
    roommateList: root.querySelector('#roommate-list'),
    summaryEmpty: root.querySelector('#roommate-summary-empty'),
    summaryList: root.querySelector('#roommate-summary-list'),
    storageWarning: root.querySelector('#storage-warning'),
    clearDataButton: root.querySelector('#clear-data-button'),
    resetConfirm: root.querySelector('#reset-confirm'),
    clearDataConfirm: root.querySelector('#clear-data-confirm'),
    clearDataCancel: root.querySelector('#clear-data-cancel'),
    resetError: root.querySelector('#reset-error'),
  };

  let state = loadState(storage);

  function getPayments() {
    return Array.isArray(state.payments) ? state.payments : [];
  }

  function persist() {
    return persistState(state, storage, elements.storageWarning);
  }

  function renderRoommateList() {
    const hasRoommates = state.roommates.length > 0;

    elements.roommateEmpty.hidden = hasRoommates;
    elements.roommateList.hidden = !hasRoommates;
    elements.roommateList.replaceChildren();

    for (const name of state.roommates) {
      const item = root.createElement('li');
      const avatar = root.createElement('span');
      const label = root.createElement('span');

      item.className = 'roommate-chip';
      avatar.className = 'avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = initialFor(name);
      label.className = 'roommate-chip-name';
      label.textContent = name;

      item.append(avatar, label);
      elements.roommateList.append(item);
    }
  }

  function renderSummary() {
    const balances = calculateNetBalances(
      state.roommates,
      state.expenses,
      getPayments(),
    );
    const debts = calculateExpenseDebts(
      state.roommates,
      state.expenses,
      getPayments(),
    ).filter((debt) => debt.outstandingCents > 0);
    const hasRoommates = state.roommates.length > 0;

    elements.summaryEmpty.hidden = hasRoommates;
    elements.summaryList.hidden = !hasRoommates;
    elements.summaryList.replaceChildren();

    for (const balance of balances) {
      const card = root.createElement('article');
      const head = root.createElement('div');
      const name = root.createElement('h3');
      const badge = root.createElement('span');
      const obligations = root.createElement('ul');
      const related = debts.filter(
        (debt) => debt.from === balance.name || debt.to === balance.name,
      );

      card.className = 'roommate-summary';
      head.className = 'roommate-summary-head';
      name.className = 'roommate-summary-name';
      name.textContent = balance.name;
      badge.className = `balance-badge balance-${balanceTone(balance.balanceCents)}`;
      badge.textContent = balanceLabel(balance.balanceCents);
      obligations.className = 'obligation-list';

      for (const debt of related) {
        const row = root.createElement('li');
        row.className = 'obligation-item';
        row.textContent = obligationText(debt, balance.name);
        obligations.append(row);
      }

      if (related.length === 0) {
        const row = root.createElement('li');
        row.className = 'obligation-item obligation-empty';
        row.textContent = 'No open expense debts.';
        obligations.append(row);
      }

      head.append(name, badge);
      card.append(head, obligations);
      elements.summaryList.append(card);
    }
  }

  function render() {
    renderRoommateList();
    renderSummary();
  }

  function setResetOpen(isOpen) {
    elements.resetConfirm.hidden = !isOpen;
    elements.clearDataButton.setAttribute('aria-expanded', String(isOpen));
  }

  elements.roommateForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const result = addRoommate(state, elements.roommateName.value);

    if (!result.ok) {
      setMessage(elements.roommateError, result.error);
      elements.roommateName.focus();
      return;
    }

    state = result.state;
    setMessage(elements.roommateError, '');
    elements.roommateName.value = '';
    persist();
    render();
    setResetOpen(false);
    announce(root, `Added roommate: ${result.name}.`);
    elements.roommateName.focus();
  });

  elements.clearDataButton.addEventListener('click', () => {
    setResetOpen(elements.resetConfirm.hidden);
    setMessage(elements.resetError, '');

    if (!elements.resetConfirm.hidden) {
      elements.clearDataConfirm.focus();
    }
  });

  elements.clearDataCancel.addEventListener('click', () => {
    setResetOpen(false);
    setMessage(elements.resetError, '');
    elements.clearDataButton.focus();
  });

  elements.clearDataConfirm.addEventListener('click', () => {
    const cleared = clearState(storage);

    if (!cleared) {
      setMessage(
        elements.resetError,
        'Could not clear local data. Check this browser’s storage settings.',
      );
      return;
    }

    state = createEmptyState();
    setResetOpen(false);
    setMessage(elements.resetError, '');
    render();
    announce(root, 'All local data has been cleared.');
    elements.clearDataButton.focus();
  });

  render();

  const view = root.defaultView;

  if (view) {
    view.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        state = loadState(storage);
        render();
      }
    });
  }
}
