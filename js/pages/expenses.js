import {
  calculateExpenseShares,
  formatCents,
  parseAmountToCents,
} from '../logic.js';
import { expenseHasPayments } from '../payments.js';
import {
  SPLIT_MODES,
  calculatePercentagePreviewCents,
  createExpenseSplit,
  formatBasisPoints,
  parsePercentageToBasisPoints,
} from '../splits.js';
import {
  addExpense,
  deleteExpense,
  sortExpensesNewestFirst,
  updateExpenseSplit,
} from '../state.js';
import { loadState } from '../storage.js';
import {
  announce,
  closeDialog,
  formatAmountInput,
  formatDate,
  openDialog,
  persistState,
  setMessage,
} from '../ui.js';

function formatSplit(expense) {
  try {
    return calculateExpenseShares(expense)
      .map((share) => `${share.name} ${formatCents(share.amountCents)}`)
      .join(' · ');
  } catch {
    return 'Split unavailable';
  }
}

export function initExpensesPage({
  root = document,
  storage,
  now = Date.now,
} = {}) {
  const elements = {
    addExpenseButton: root.querySelector('#add-expense-button'),
    noRoommatesNote: root.querySelector('#no-roommates-note'),
    expenseDialog: root.querySelector('#expense-dialog'),
    expenseDialogTitle: root.querySelector('#expense-dialog-title'),
    closeExpenseDialog: root.querySelector('#close-expense-dialog'),
    expenseForm: root.querySelector('#expense-form'),
    expenseDescription: root.querySelector('#expense-description'),
    expenseAmount: root.querySelector('#expense-amount'),
    expensePayer: root.querySelector('#expense-payer'),
    expenseParticipants: root.querySelector('#expense-participants'),
    expenseSplitMode: root.querySelector('#expense-split-mode'),
    splitInputs: root.querySelector('#split-inputs'),
    splitSummary: root.querySelector('#split-summary'),
    editModeNotice: root.querySelector('#edit-mode-notice'),
    expenseSubmit: root.querySelector('#expense-submit'),
    cancelEdit: root.querySelector('#cancel-edit-button'),
    expenseError: root.querySelector('#expense-error'),
    expenseEmpty: root.querySelector('#history-empty'),
    expenseList: root.querySelector('#expense-list'),
    historyError: root.querySelector('#history-error'),
    storageWarning: root.querySelector('#storage-warning'),
  };

  let state = loadState(storage);
  let editingExpenseId = null;

  function getPayments() {
    return Array.isArray(state.payments) ? state.payments : [];
  }

  function getEditingExpense() {
    if (!editingExpenseId) {
      return null;
    }

    return (
      state.expenses.find((expense) => expense.id === editingExpenseId) ?? null
    );
  }

  function getSelectedParticipants() {
    return [
      ...elements.expenseParticipants.querySelectorAll(
        'input[type="checkbox"]:checked',
      ),
    ].map((input) => input.value);
  }

  function persist() {
    return persistState(state, storage, elements.storageWarning);
  }

  function readSplitInputValues() {
    const mode = elements.splitInputs.dataset.mode ?? 'equal';
    const values = new Map();

    for (const input of elements.splitInputs.querySelectorAll(
      'input[data-split-name]',
    )) {
      values.set(input.dataset.splitName, input.value);
    }

    return { mode, values };
  }

  function initialSplitValues(mode, editingExpense) {
    const values = new Map();
    const split = editingExpense?.split;

    if (!split || split.mode !== mode) {
      return values;
    }

    if (mode === 'custom' && Array.isArray(split.allocations)) {
      for (const allocation of split.allocations) {
        values.set(allocation.name, formatAmountInput(allocation.amountCents));
      }
    }

    if (mode === 'percentage' && Array.isArray(split.percentages)) {
      for (const percentage of split.percentages) {
        values.set(
          percentage.name,
          formatBasisPoints(percentage.basisPoints),
        );
      }
    }

    return values;
  }

  function renderSplitInputs() {
    const mode = elements.expenseSplitMode.value;
    const participants = getSelectedParticipants();
    const previous = readSplitInputValues();
    const editingExpense = getEditingExpense();
    const editingValues =
      editingExpense?.split?.mode === mode
        ? initialSplitValues(mode, editingExpense)
        : null;
    const values =
      editingValues ??
      (previous.mode === mode ? previous.values : new Map());

    elements.splitInputs.dataset.mode = mode;
    elements.splitInputs.replaceChildren();

    if (mode === 'equal') {
      updateSplitSummary();
      return;
    }

    const rows = participants.map((name, index) => {
      const id = `split-input-${mode}-${index}`;
      const row = root.createElement('div');
      const label = root.createElement('label');
      const input = root.createElement('input');

      row.className = 'split-row';
      label.htmlFor = id;
      label.textContent = mode === 'custom' ? `${name} ($)` : `${name} (%)`;
      input.type = 'text';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.id = id;
      input.dataset.splitName = name;
      input.placeholder = mode === 'custom' ? '0.00' : '0';
      input.value = values.get(name) ?? '';

      row.append(label, input);
      return row;
    });

    elements.splitInputs.replaceChildren(...rows);
    updateSplitSummary();
  }

  function setSplitSummary(message, isInvalid) {
    elements.splitSummary.textContent = message;
    elements.splitSummary.classList.toggle('is-invalid', isInvalid);
  }

  function updateSplitSummary() {
    const mode = elements.expenseSplitMode.value;
    const participants = getSelectedParticipants();
    const amountResult = parseAmountToCents(elements.expenseAmount.value);

    if (elements.expenseAmount.value.trim() === '') {
      setSplitSummary('', false);
      return;
    }

    if (participants.length === 0) {
      setSplitSummary('Select at least one participant.', true);
      return;
    }

    if (!amountResult.ok) {
      setSplitSummary('Enter a valid total amount to preview the split.', true);
      return;
    }

    const amountCents = amountResult.cents;

    if (mode === 'equal') {
      setSplitSummary(
        `Equal split · ${formatCents(amountCents)} allocated · ${formatCents(
          0,
        )} remaining.`,
        false,
      );
      return;
    }

    if (mode === 'custom') {
      let allocatedCents = 0;
      let invalidCount = 0;

      for (const input of elements.splitInputs.querySelectorAll(
        'input[data-split-name]',
      )) {
        const parsed = parseAmountToCents(input.value);

        if (!parsed.ok) {
          invalidCount += 1;
        } else {
          allocatedCents += parsed.cents;
        }
      }

      const remainingCents = amountCents - allocatedCents;
      const invalidNote =
        invalidCount > 0
          ? ` ${invalidCount} participant${
              invalidCount === 1 ? '' : 's'
            } need a valid amount.`
          : '';

      setSplitSummary(
        `Allocated ${formatCents(allocatedCents)} · Remaining ${formatCents(
          remainingCents,
        )}.${invalidNote}`,
        invalidCount > 0 || remainingCents !== 0,
      );
      return;
    }

    const entries = [];
    let invalidCount = 0;

    for (const input of elements.splitInputs.querySelectorAll(
      'input[data-split-name]',
    )) {
      const parsed = parsePercentageToBasisPoints(input.value);

      if (!parsed.ok) {
        invalidCount += 1;
      } else {
        entries.push({ name: input.dataset.splitName, ...parsed });
      }
    }

    const totalBasisPoints = entries.reduce(
      (total, entry) => total + entry.basisPoints,
      0,
    );
    const exact = createExpenseSplit('percentage', amountCents, participants, {
      percentages: Object.fromEntries(
        [...elements.splitInputs.querySelectorAll('input[data-split-name]')].map(
          (input) => [input.dataset.splitName, input.value],
        ),
      ),
    });
    const allocatedCents = exact.ok
      ? amountCents
      : calculatePercentagePreviewCents(amountCents, entries);
    const remainingCents = amountCents - allocatedCents;
    const invalidNote =
      invalidCount > 0
        ? ` ${invalidCount} participant${
            invalidCount === 1 ? '' : 's'
          } need a valid percentage.`
        : '';

    setSplitSummary(
      `Allocated ${formatCents(allocatedCents)} · Remaining ${formatCents(
        remainingCents,
      )} · ${formatBasisPoints(totalBasisPoints)}% assigned.${invalidNote}`,
      invalidCount > 0 || !exact.ok,
    );
  }

  function renderFormControls() {
    const editingExpense = getEditingExpense();

    if (editingExpenseId && !editingExpense) {
      editingExpenseId = null;
    }

    const hasRoommates = state.roommates.length > 0;

    elements.addExpenseButton.disabled = !hasRoommates;
    elements.noRoommatesNote.hidden = hasRoommates;
    elements.expenseDialogTitle.textContent = editingExpense
      ? 'Edit expense split'
      : 'Add expense';
    elements.expenseSubmit.textContent = editingExpense
      ? 'Save split'
      : 'Add expense';
    elements.cancelEdit.hidden = !editingExpense;

    if (!hasRoommates) {
      elements.expensePayer.replaceChildren();
      elements.expenseParticipants.replaceChildren();
      elements.splitInputs.replaceChildren();
      setSplitSummary('', false);
      setMessage(elements.editModeNotice, '');
      return;
    }

    const selectedPayer = editingExpense
      ? editingExpense.payer
      : elements.expensePayer.value;
    const payerOptions = state.roommates.map((name) => {
      const option = root.createElement('option');
      option.value = name;
      option.textContent = name;
      return option;
    });

    elements.expensePayer.replaceChildren(...payerOptions);

    if (state.roommates.includes(selectedPayer)) {
      elements.expensePayer.value = selectedPayer;
    } else {
      elements.expensePayer.value = state.roommates[0];
    }

    const previousCheckboxes = [
      ...elements.expenseParticipants.querySelectorAll(
        'input[type="checkbox"]',
      ),
    ];
    const hadPrevious = previousCheckboxes.length > 0;
    const previousChecked = new Set(
      previousCheckboxes
        .filter((input) => input.checked)
        .map((input) => input.value),
    );
    const checkedNames = editingExpense
      ? new Set(editingExpense.participants)
      : hadPrevious
        ? previousChecked
        : null;

    const checkboxRows = state.roommates.map((name, index) => {
      const id = `expense-participant-${index}`;
      const row = root.createElement('div');
      const input = root.createElement('input');
      const label = root.createElement('label');

      row.className = 'checkbox-row';
      input.type = 'checkbox';
      input.id = id;
      input.name = 'participants';
      input.value = name;
      input.checked = checkedNames ? checkedNames.has(name) : true;
      input.disabled = Boolean(editingExpense);
      label.htmlFor = id;
      label.textContent = name;

      row.append(input, label);
      return row;
    });

    elements.expenseParticipants.replaceChildren(...checkboxRows);

    elements.expenseDescription.disabled = Boolean(editingExpense);
    elements.expenseAmount.disabled = Boolean(editingExpense);
    elements.expensePayer.disabled = Boolean(editingExpense);

    if (editingExpense) {
      elements.expenseDescription.value = editingExpense.description;
      elements.expenseAmount.value = formatAmountInput(
        editingExpense.amountCents,
      );
      elements.expenseSplitMode.value = editingExpense.split?.mode ?? 'equal';
      setMessage(
        elements.editModeNotice,
        `Editing the split for "${editingExpense.description}". Amount and participants stay locked.`,
      );
    } else {
      if (!SPLIT_MODES.includes(elements.expenseSplitMode.value)) {
        elements.expenseSplitMode.value = 'equal';
      }

      setMessage(elements.editModeNotice, '');
    }

    renderSplitInputs();
  }

  function createExpenseItem(expense) {
    const item = root.createElement('li');
    const main = root.createElement('div');
    const description = root.createElement('h3');
    const meta = root.createElement('p');
    const split = root.createElement('p');
    const side = root.createElement('div');
    const amount = root.createElement('span');
    const actions = root.createElement('div');
    const editButton = root.createElement('button');
    const removeButton = root.createElement('button');

    item.className = 'expense-item';
    main.className = 'expense-main';
    description.className = 'expense-description';
    description.textContent = expense.description;
    meta.className = 'expense-meta';
    meta.textContent = `Paid by ${expense.payer} · ${formatDate(
      expense.createdAt,
    )}`;
    split.className = 'expense-split';
    split.textContent = formatSplit(expense);
    side.className = 'expense-side';
    amount.className = 'expense-amount';
    amount.textContent = formatCents(expense.amountCents);
    actions.className = 'expense-actions';
    editButton.type = 'button';
    editButton.className = 'button-secondary button-small';
    editButton.dataset.editExpenseId = expense.id;
    editButton.setAttribute(
      'aria-label',
      `Edit split for expense: ${expense.description}`,
    );
    editButton.textContent = 'Edit split';
    removeButton.type = 'button';
    removeButton.className = 'button-danger button-small';
    removeButton.dataset.expenseId = expense.id;
    removeButton.setAttribute(
      'aria-label',
      `Delete expense: ${expense.description}`,
    );
    removeButton.textContent = 'Delete';

    actions.append(editButton, removeButton);
    main.append(description, meta, split);
    side.append(amount, actions);
    item.append(main, side);

    return item;
  }

  function renderHistory() {
    const expenses = sortExpensesNewestFirst(state.expenses);
    const hasExpenses = expenses.length > 0;

    elements.expenseList.replaceChildren();
    elements.expenseEmpty.hidden = hasExpenses;
    elements.expenseList.hidden = !hasExpenses;

    for (const expense of expenses) {
      elements.expenseList.append(createExpenseItem(expense));
    }
  }

  function render() {
    renderFormControls();
    renderHistory();
  }

  function focusExpenseField(field) {
    const targets = {
      description: elements.expenseDescription,
      amount: elements.expenseAmount,
      payer: elements.expensePayer,
      participants: elements.expenseParticipants.querySelector(
        'input[type="checkbox"]',
      ),
      split:
        elements.splitInputs.querySelector('input[data-split-name]') ??
        elements.expenseSplitMode,
    };

    (targets[field] ?? elements.expenseDescription).focus();
  }

  function readSplitValuesForSubmit(mode) {
    const values = {};

    for (const input of elements.splitInputs.querySelectorAll(
      'input[data-split-name]',
    )) {
      values[input.dataset.splitName] = input.value;
    }

    return mode === 'custom'
      ? { customAmounts: values }
      : mode === 'percentage'
        ? { percentages: values }
        : {};
  }

  function resetFormFields() {
    elements.expenseDescription.value = '';
    elements.expenseAmount.value = '';
    elements.expenseSplitMode.value = 'equal';
    setMessage(elements.expenseError, '');
    setMessage(elements.editModeNotice, '');

    for (const input of elements.expenseParticipants.querySelectorAll(
      'input[type="checkbox"]',
    )) {
      input.checked = true;
    }
  }

  function handleDialogClosed() {
    editingExpenseId = null;
    resetFormFields();
    render();
    elements.addExpenseButton.focus();
  }

  function closeEditor() {
    if (!elements.expenseDialog.open) {
      handleDialogClosed();
      return;
    }

    closeDialog(elements.expenseDialog);
  }

  function openAddDialog() {
    if (state.roommates.length === 0) {
      return;
    }

    editingExpenseId = null;
    resetFormFields();
    setMessage(elements.historyError, '');
    render();
    openDialog(elements.expenseDialog);
    elements.expenseDescription.focus();
  }

  function openEditDialog(expenseId) {
    const expense = state.expenses.find((entry) => entry.id === expenseId);

    if (!expense) {
      return;
    }

    if (expenseHasPayments(getPayments(), expense.id)) {
      const message =
        'This expense has recorded payments. Delete those payments before editing the split.';
      setMessage(elements.historyError, message);
      announce(root, message);
      return;
    }

    editingExpenseId = expense.id;
    setMessage(elements.expenseError, '');
    setMessage(elements.historyError, '');
    render();
    openDialog(elements.expenseDialog);
    elements.expenseSplitMode.focus();
  }

  elements.addExpenseButton.addEventListener('click', openAddDialog);
  elements.closeExpenseDialog.addEventListener('click', closeEditor);
  elements.cancelEdit.addEventListener('click', closeEditor);
  elements.expenseAmount.addEventListener('input', updateSplitSummary);

  elements.expenseSplitMode.addEventListener('change', () => {
    renderSplitInputs();
  });

  elements.expenseParticipants.addEventListener('change', () => {
    renderSplitInputs();
  });

  elements.splitInputs.addEventListener('input', updateSplitSummary);

  elements.expenseDialog.addEventListener('close', handleDialogClosed);

  elements.expenseDialog.addEventListener('click', (event) => {
    if (event.target === elements.expenseDialog) {
      closeEditor();
    }
  });

  elements.expenseForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const mode = elements.expenseSplitMode.value;
    const splitValues = readSplitValuesForSubmit(mode);

    if (editingExpenseId) {
      const result = updateExpenseSplit(state, editingExpenseId, {
        mode,
        ...splitValues,
      });

      if (!result.ok) {
        setMessage(elements.expenseError, result.error);
        focusExpenseField(result.field);
        return;
      }

      state = result.state;
      editingExpenseId = null;
      persist();
      render();
      closeEditor();
      announce(root, `Updated split for ${result.expense.description}.`);
      return;
    }

    const participants = getSelectedParticipants();
    const result = addExpense(
      state,
      {
        description: elements.expenseDescription.value,
        amount: elements.expenseAmount.value,
        payer: elements.expensePayer.value,
        participants,
        splitMode: mode,
        ...splitValues,
      },
      { now: now() },
    );

    if (!result.ok) {
      setMessage(elements.expenseError, result.error);
      focusExpenseField(result.field);
      return;
    }

    state = result.state;
    persist();
    render();
    closeEditor();
    announce(root, `Added expense: ${result.expense.description}.`);
  });

  elements.expenseList.addEventListener('click', (event) => {
    const editButton = event.target.closest?.('button[data-edit-expense-id]');

    if (editButton) {
      openEditDialog(editButton.dataset.editExpenseId);
      return;
    }

    const button = event.target.closest?.('button[data-expense-id]');

    if (!button) {
      return;
    }

    const expense = state.expenses.find(
      (entry) => entry && entry.id === button.dataset.expenseId,
    );

    if (expense && expenseHasPayments(getPayments(), expense.id)) {
      const message =
        'This expense has recorded payments. Delete those payments before deleting the expense.';
      setMessage(elements.historyError, message);
      announce(root, message);
      return;
    }

    if (editingExpenseId === button.dataset.expenseId) {
      closeEditor();
    }

    state = deleteExpense(state, button.dataset.expenseId);
    setMessage(elements.historyError, '');
    persist();
    render();
    announce(
      root,
      expense
        ? `Deleted expense: ${expense.description}.`
        : 'Expense deleted.',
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
