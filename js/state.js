import { parseAmountToCents } from './logic.js';
import { createExpenseSplit } from './splits.js';

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasList(state, key) {
  return isRecord(state) && Array.isArray(state[key]);
}

function normalizeName(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function sameName(a, b) {
  return normalizeName(a).toLowerCase() === normalizeName(b).toLowerCase();
}

function normalizeParticipants(value, roommates) {
  if (!Array.isArray(value)) {
    return {
      ok: false,
      field: 'participants',
      error: 'Select at least one participant.',
    };
  }

  const participants = [];
  const seen = new Set();

  for (const entry of value) {
    if (typeof entry !== 'string') {
      return {
        ok: false,
        field: 'participants',
        error: 'Select at least one participant.',
      };
    }

    const name = entry.trim();

    if (name === '') {
      continue;
    }

    if (!roommates.includes(name)) {
      return {
        ok: false,
        field: 'participants',
        error: 'Participants must be on the roommate list.',
      };
    }

    if (!seen.has(name)) {
      seen.add(name);
      participants.push(name);
    }
  }

  if (participants.length === 0) {
    return {
      ok: false,
      field: 'participants',
      error: 'Select at least one participant.',
    };
  }

  return { ok: true, participants };
}

function nextExpenseId(expenses, createdAt) {
  const base = `expense-${createdAt}`;
  let candidate = base;
  let suffix = 2;

  while (
    expenses.some((expense) => isRecord(expense) && expense.id === candidate)
  ) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

/**
 * Add a trimmed roommate name without mutating the supplied state.
 * Names are compared case-insensitively to avoid near-duplicate roommates.
 *
 * @param {{ version: number, roommates: string[], expenses: object[] }} state
 * @param {unknown} rawName
 * @returns {{ ok: true, name: string, state: object } | { ok: false, field: string, error: string }}
 */
export function addRoommate(state, rawName) {
  if (!hasList(state, 'roommates') || !Array.isArray(state.expenses)) {
    return {
      ok: false,
      field: 'name',
      error: 'Could not update the roommate list.',
    };
  }

  const name = normalizeName(rawName);

  if (name === '') {
    return {
      ok: false,
      field: 'name',
      error: 'Enter a roommate name.',
    };
  }

  if (state.roommates.some((roommate) => sameName(roommate, name))) {
    return {
      ok: false,
      field: 'name',
      error: 'That roommate is already on the list.',
    };
  }

  return {
    ok: true,
    name,
    state: {
      ...state,
      roommates: [...state.roommates, name],
    },
  };
}

/**
 * Validate and append a shared expense using integer cents. The state is not
 * mutated; the returned state can be persisted directly.
 *
 * @param {{ version: number, roommates: string[], expenses: object[] }} state
 * @param {{ description?: unknown, amount?: unknown, payer?: unknown, participants?: unknown }} input
 * @param {{ now?: number }} [options]
 * @returns {{ ok: true, expense: object, state: object } | { ok: false, field: string, error: string }}
 */
export function addExpense(state, input, options = {}) {
  if (
    !hasList(state, 'roommates') ||
    !Array.isArray(state.expenses) ||
    !isRecord(input)
  ) {
    return {
      ok: false,
      field: 'description',
      error: 'Could not add the expense.',
    };
  }

  const description = normalizeName(input.description);

  if (description === '') {
    return {
      ok: false,
      field: 'description',
      error: 'Enter a description.',
    };
  }

  const amount = parseAmountToCents(input.amount);

  if (!amount.ok) {
    return { ok: false, field: 'amount', error: amount.error };
  }

  if (amount.cents === 0) {
    return {
      ok: false,
      field: 'amount',
      error: 'Enter an amount greater than $0.00.',
    };
  }

  const payer = normalizeName(input.payer);

  if (!state.roommates.includes(payer)) {
    return {
      ok: false,
      field: 'payer',
      error: 'Choose who paid from the roommate list.',
    };
  }

  const participantsResult = normalizeParticipants(
    input.participants,
    state.roommates,
  );

  if (!participantsResult.ok) {
    return participantsResult;
  }

  const splitResult = createExpenseSplit(
    input.splitMode ?? 'equal',
    amount.cents,
    participantsResult.participants,
    input,
  );

  if (!splitResult.ok) {
    return { ok: false, field: 'split', error: splitResult.error };
  }

  const requestedNow = isRecord(options) ? options.now : undefined;
  const createdAt =
    Number.isSafeInteger(requestedNow) && requestedNow >= 0
      ? requestedNow
      : Date.now();

  const expense = {
    id: nextExpenseId(state.expenses, createdAt),
    description,
    amountCents: amount.cents,
    payer,
    participants: participantsResult.participants,
    createdAt,
  };

  if (splitResult.split) {
    expense.split = splitResult.split;
  }

  return {
    ok: true,
    expense,
    state: {
      ...state,
      expenses: [...state.expenses, expense],
    },
  };
}

/**
 * Replace an existing expense's split. Description, amount, payer, and
 * participants stay locked. Expenses with recorded payments cannot be edited.
 *
 * @param {{ version: number, roommates: string[], expenses: object[], payments?: object[] }} state
 * @param {unknown} expenseId
 * @param {{ mode?: unknown, customAmounts?: Record<string, unknown>, percentages?: Record<string, unknown> }} splitInput
 * @returns {{ ok: true, expense: object, state: object } | { ok: false, field: string, error: string }}
 */
export function updateExpenseSplit(state, expenseId, splitInput) {
  if (
    !hasList(state, 'expenses') ||
    typeof expenseId !== 'string' ||
    !isRecord(splitInput)
  ) {
    return {
      ok: false,
      field: 'split',
      error: 'Could not update the split.',
    };
  }

  const payments = Array.isArray(state.payments) ? state.payments : [];

  if (
    payments.some(
      (payment) => isRecord(payment) && payment.expenseId === expenseId,
    )
  ) {
    return {
      ok: false,
      field: 'split',
      error:
        'This expense has recorded payments. Delete those payments before editing the split.',
    };
  }

  const index = state.expenses.findIndex(
    (expense) => isRecord(expense) && expense.id === expenseId,
  );

  if (index === -1) {
    return { ok: false, field: 'split', error: 'Expense not found.' };
  }

  const expense = state.expenses[index];
  const splitResult = createExpenseSplit(
    splitInput.mode ?? 'equal',
    expense.amountCents,
    expense.participants,
    splitInput,
  );

  if (!splitResult.ok) {
    return { ok: false, field: 'split', error: splitResult.error };
  }

  const updatedExpense = { ...expense };

  if (splitResult.split) {
    updatedExpense.split = splitResult.split;
  } else {
    delete updatedExpense.split;
  }

  const expenses = [...state.expenses];
  expenses[index] = updatedExpense;

  return {
    ok: true,
    expense: updatedExpense,
    state: { ...state, expenses },
  };
}

/**
 * Remove an expense by id without mutating the supplied state.
 *
 * @param {{ version: number, roommates: string[], expenses: object[] }} state
 * @param {unknown} expenseId
 * @returns {object}
 */
export function deleteExpense(state, expenseId) {
  if (!hasList(state, 'expenses') || typeof expenseId !== 'string') {
    return state;
  }

  if (
    Array.isArray(state.payments) &&
    state.payments.some(
      (payment) => isRecord(payment) && payment.expenseId === expenseId,
    )
  ) {
    return state;
  }

  return {
    ...state,
    expenses: state.expenses.filter(
      (expense) => !isRecord(expense) || expense.id !== expenseId,
    ),
  };
}

/**
 * Return a newest-first copy of the expense list. Equal timestamps are ordered
 * by id so the result is deterministic.
 *
 * @param {object[]} expenses
 * @returns {object[]}
 */
export function sortExpensesNewestFirst(expenses) {
  if (!Array.isArray(expenses)) {
    return [];
  }

  return [...expenses].sort((a, b) => {
    const aCreated =
      isRecord(a) && Number.isSafeInteger(a.createdAt) ? a.createdAt : 0;
    const bCreated =
      isRecord(b) && Number.isSafeInteger(b.createdAt) ? b.createdAt : 0;

    if (aCreated !== bCreated) {
      return bCreated - aCreated;
    }

    const aId = isRecord(a) && typeof a.id === 'string' ? a.id : '';
    const bId = isRecord(b) && typeof b.id === 'string' ? b.id : '';

    if (aId < bId) return -1;
    if (aId > bId) return 1;
    return 0;
  });
}
