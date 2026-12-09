import {
  calculateNetBalances,
  calculateSettlement,
  formatCents,
} from '../logic.js';
import {
  addPayment,
  calculateExpenseDebts,
  deletePayment,
  sortPaymentsNewestFirst,
} from '../payments.js';
import { loadState } from '../storage.js';
import {
  announce,
  closeDialog,
  formatAmountInput,
  formatDateTime,
  openDialog,
  persistState,
  setMessage,
} from '../ui.js';

export function initPaymentsPage({
  root = document,
  storage,
  now = Date.now,
} = {}) {
  const elements = {
    recordPaymentButton: root.querySelector('#record-payment-button'),
    debtsEmpty: root.querySelector('#debts-empty'),
    debtList: root.querySelector('#debt-list'),
    paymentsError: root.querySelector('#payments-error'),
    settlementEmpty: root.querySelector('#settlement-empty'),
    settlementList: root.querySelector('#settlement-list'),
    historyEmpty: root.querySelector('#payment-history-empty'),
    historyList: root.querySelector('#payment-history-list'),
    storageWarning: root.querySelector('#storage-warning'),
    paymentDialog: root.querySelector('#payment-dialog'),
    paymentForm: root.querySelector('#payment-form'),
    closePaymentDialog: root.querySelector('#close-payment-dialog'),
    cancelPayment: root.querySelector('#cancel-payment-button'),
    paymentDebt: root.querySelector('#payment-debt'),
    paymentDebtHelp: root.querySelector('#payment-debt-help'),
    paymentAmount: root.querySelector('#payment-amount'),
    paymentError: root.querySelector('#payment-error'),
  };

  let state = loadState(storage);
  let currentDebts = [];
  let dialogDebts = [];

  function getPayments() {
    return Array.isArray(state.payments) ? state.payments : [];
  }

  function persist() {
    return persistState(state, storage, elements.storageWarning);
  }

  function openDebts() {
    return calculateExpenseDebts(
      state.roommates,
      state.expenses,
      getPayments(),
    ).filter((debt) => debt.outstandingCents > 0);
  }

  function renderDebts() {
    currentDebts = openDebts();
    const hasDebts = currentDebts.length > 0;

    elements.recordPaymentButton.disabled = !hasDebts;
    elements.debtsEmpty.hidden = hasDebts;
    elements.debtList.hidden = !hasDebts;
    elements.debtList.replaceChildren();

    currentDebts.forEach((debt, index) => {
      const item = root.createElement('li');
      const main = root.createElement('div');
      const title = root.createElement('h3');
      const meta = root.createElement('p');
      const progress = root.createElement('p');
      const side = root.createElement('div');
      const amount = root.createElement('span');
      const actions = root.createElement('div');
      const fullButton = root.createElement('button');
      const partialButton = root.createElement('button');

      item.className = 'debt-item';
      main.className = 'debt-main';
      title.className = 'debt-title';
      title.textContent = debt.description;
      meta.className = 'debt-meta';
      meta.textContent = `${debt.from} owes ${debt.to}`;
      progress.className = 'debt-progress';
      progress.textContent =
        debt.paidCents > 0
          ? `${formatCents(debt.paidCents)} of ${formatCents(
              debt.amountCents,
            )} paid`
          : `Original share ${formatCents(debt.amountCents)}`;
      side.className = 'debt-side';
      amount.className = 'debt-amount';
      amount.textContent = `${formatCents(debt.outstandingCents)} remaining`;
      actions.className = 'debt-actions';
      fullButton.type = 'button';
      fullButton.className = 'button-primary button-small';
      fullButton.dataset.debtIndex = String(index);
      fullButton.dataset.paymentMode = 'full';
      fullButton.textContent = 'Mark as paid';
      fullButton.setAttribute(
        'aria-label',
        `Mark ${debt.description} debt from ${debt.from} to ${debt.to} as paid`,
      );
      partialButton.type = 'button';
      partialButton.className = 'button-secondary button-small';
      partialButton.dataset.debtIndex = String(index);
      partialButton.dataset.paymentMode = 'partial';
      partialButton.textContent = 'Partial';
      partialButton.setAttribute(
        'aria-label',
        `Record a partial payment for ${debt.description}`,
      );

      actions.append(partialButton, fullButton);
      main.append(title, meta, progress);
      side.append(amount, actions);
      item.append(main, side);
      elements.debtList.append(item);
    });
  }

  function renderSettlement() {
    const balances = calculateNetBalances(
      state.roommates,
      state.expenses,
      getPayments(),
    );
    const settlement = calculateSettlement(balances);
    const hasSettlement = settlement.length > 0;

    elements.settlementEmpty.hidden = hasSettlement;
    elements.settlementList.hidden = !hasSettlement;
    elements.settlementList.replaceChildren();

    for (const transfer of settlement) {
      const item = root.createElement('li');
      const route = root.createElement('span');
      const amount = root.createElement('span');

      item.className = 'payment-item';
      route.className = 'payment-route';
      route.textContent = `${transfer.from} → ${transfer.to}`;
      amount.className = 'payment-amount';
      amount.textContent = formatCents(transfer.amountCents);

      item.append(route, amount);
      elements.settlementList.append(item);
    }
  }

  function findExpense(expenseId) {
    return (
      state.expenses.find((expense) => expense.id === expenseId) ?? null
    );
  }

  function renderHistory() {
    const payments = sortPaymentsNewestFirst(getPayments());
    const hasHistory = payments.length > 0;

    elements.historyEmpty.hidden = hasHistory;
    elements.historyList.hidden = !hasHistory;
    elements.historyList.replaceChildren();

    for (const payment of payments) {
      const expense = payment.expenseId
        ? findExpense(payment.expenseId)
        : null;
      const item = root.createElement('li');
      const main = root.createElement('div');
      const title = root.createElement('h3');
      const meta = root.createElement('p');
      const side = root.createElement('div');
      const amount = root.createElement('span');
      const removeButton = root.createElement('button');

      item.className = 'payment-history-item';
      main.className = 'payment-history-main';
      title.className = 'payment-history-title';
      title.textContent = `${payment.from} paid ${payment.to}`;
      meta.className = 'payment-history-meta';
      meta.textContent = [
        expense ? expense.description : 'General payment',
        formatDateTime(payment.createdAt),
      ].join(' · ');
      side.className = 'payment-history-side';
      amount.className = 'payment-history-amount';
      amount.textContent = formatCents(payment.amountCents);
      removeButton.type = 'button';
      removeButton.className = 'button-danger button-small';
      removeButton.dataset.paymentId = payment.id;
      removeButton.textContent = 'Delete';
      removeButton.setAttribute(
        'aria-label',
        `Delete payment from ${payment.from} to ${payment.to}`,
      );

      side.append(amount, removeButton);
      main.append(title, meta);
      item.append(main, side);
      elements.historyList.append(item);
    }
  }

  function render() {
    renderDebts();
    renderSettlement();
    renderHistory();
  }

  function debtOptionLabel(debt) {
    return `${debt.from} → ${debt.to} · ${debt.description} (${formatCents(
      debt.outstandingCents,
    )})`;
  }

  function renderPaymentOptions(selectedIndex) {
    dialogDebts = openDebts();
    const options = dialogDebts.map((debt, index) => {
      const option = root.createElement('option');
      option.value = String(index);
      option.textContent = debtOptionLabel(debt);
      return option;
    });

    elements.paymentDebt.replaceChildren(...options);

    if (options.length === 0) {
      elements.paymentDebtHelp.textContent = 'No outstanding expense debts.';
      return;
    }

    const index =
      Number.isInteger(selectedIndex) &&
      selectedIndex >= 0 &&
      selectedIndex < dialogDebts.length
        ? selectedIndex
        : 0;

    elements.paymentDebt.value = String(index);
    updatePaymentHelp();
  }

  function updatePaymentHelp() {
    const debt = dialogDebts[Number(elements.paymentDebt.value)];

    if (!debt) {
      elements.paymentDebtHelp.textContent = '';
      return;
    }

    elements.paymentDebtHelp.textContent = `${formatCents(
      debt.outstandingCents,
    )} outstanding on ${debt.description}.`;
  }

  function handleDialogClosed() {
    setMessage(elements.paymentError, '');
    elements.paymentAmount.value = '';
    elements.paymentDebtHelp.textContent = '';
  }

  function closePaymentEditor() {
    if (!elements.paymentDialog.open) {
      handleDialogClosed();
      return;
    }

    closeDialog(elements.paymentDialog);
  }

  function openPaymentDialog({ debtIndex = 0, amountCents = null } = {}) {
    const debts = openDebts();

    if (debts.length === 0) {
      return;
    }

    const index =
      Number.isInteger(debtIndex) && debtIndex >= 0 && debtIndex < debts.length
        ? debtIndex
        : 0;

    setMessage(elements.paymentError, '');
    renderPaymentOptions(index);
    elements.paymentAmount.value =
      amountCents === null ? '' : formatAmountInput(amountCents);
    openDialog(elements.paymentDialog);

    if (amountCents === null) {
      elements.paymentAmount.focus();
    } else {
      elements.paymentAmount.focus();
      elements.paymentAmount.select();
    }
  }

  elements.recordPaymentButton.addEventListener('click', () => {
    openPaymentDialog();
  });

  elements.debtList.addEventListener('click', (event) => {
    const button = event.target.closest?.('button[data-debt-index]');

    if (!button) {
      return;
    }

    const debt = currentDebts[Number(button.dataset.debtIndex)];

    if (!debt) {
      return;
    }

    if (button.dataset.paymentMode === 'full') {
      openPaymentDialog({
        debtIndex: Number(button.dataset.debtIndex),
        amountCents: debt.outstandingCents,
      });
      return;
    }

    openPaymentDialog({ debtIndex: Number(button.dataset.debtIndex) });
  });

  elements.paymentDebt.addEventListener('change', () => {
    setMessage(elements.paymentError, '');
    updatePaymentHelp();
  });
  elements.closePaymentDialog.addEventListener('click', closePaymentEditor);
  elements.cancelPayment.addEventListener('click', closePaymentEditor);
  elements.paymentDialog.addEventListener('close', handleDialogClosed);
  elements.paymentDialog.addEventListener('click', (event) => {
    if (event.target === elements.paymentDialog) {
      closePaymentEditor();
    }
  });

  elements.paymentForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const debt = dialogDebts[Number(elements.paymentDebt.value)];

    if (!debt) {
      setMessage(elements.paymentError, 'Choose an outstanding expense debt.');
      return;
    }

    const result = addPayment(
      getPayments(),
      {
        expenseId: debt.expenseId,
        from: debt.from,
        to: debt.to,
        amount: elements.paymentAmount.value,
      },
      {
        roommates: state.roommates,
        expenses: state.expenses,
      },
      { now: now() },
    );

    if (!result.ok) {
      setMessage(elements.paymentError, result.error);
      elements.paymentAmount.focus();
      return;
    }

    state = { ...state, payments: result.payments };
    setMessage(elements.paymentsError, '');
    persist();
    render();
    closePaymentEditor();
    announce(
      root,
      `Recorded payment of ${formatCents(result.payment.amountCents)} from ${
        result.payment.from
      } to ${result.payment.to}.`,
    );
  });

  elements.historyList.addEventListener('click', (event) => {
    const button = event.target.closest?.('button[data-payment-id]');

    if (!button) {
      return;
    }

    const payment = getPayments().find(
      (entry) => entry.id === button.dataset.paymentId,
    );

    state = {
      ...state,
      payments: deletePayment(getPayments(), button.dataset.paymentId),
    };
    persist();
    render();
    announce(
      root,
      payment
        ? `Deleted payment from ${payment.from} to ${payment.to}.`
        : 'Payment deleted.',
    );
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
