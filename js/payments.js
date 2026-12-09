import {
  calculateExpenseShares,
  formatCents,
  parseAmountToCents,
} from './logic.js';

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyName(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function compareNames(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function normalizeTimestamp(value) {
  if (Number.isSafeInteger(value) && value >= 0) {
    return value;
  }

  return 0;
}

function paymentKey(expenseId, from, to) {
  return `${expenseId ?? ''}\u0000${from}\u0000${to}`;
}

function paymentSignature(payment) {
  return [
    payment.expenseId ?? '',
    payment.from,
    payment.to,
    payment.amountCents,
    payment.createdAt,
  ].join('\u0000');
}

const DUPLICATE_PAYMENT_WINDOW_MS = 10_000;

function paymentIdentity(payment) {
  return [
    payment.expenseId ?? '',
    payment.from,
    payment.to,
    payment.amountCents,
  ].join('\u0000');
}

function hasRecentDuplicatePayment(payments, candidate) {
  return payments.some((payment) => {
    if (
      !isRecord(payment) ||
      paymentIdentity(payment) !== paymentIdentity(candidate)
    ) {
      return false;
    }

    const createdAt = Number.isSafeInteger(payment.createdAt)
      ? payment.createdAt
      : 0;

    return (
      Math.abs(candidate.createdAt - createdAt) <= DUPLICATE_PAYMENT_WINDOW_MS
    );
  });
}

function nextPaymentId(payments, createdAt) {
  const base = `payment-${createdAt}`;
  let candidate = base;
  let suffix = 2;

  while (
    payments.some((payment) => isRecord(payment) && payment.id === candidate)
  ) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function uniquePaymentId(rawId, index, usedIds) {
  if (rawId !== '' && !usedIds.has(rawId)) {
    return rawId;
  }

  const base = `payment-${index + 1}`;
  let candidate = base;
  let suffix = 2;

  while (usedIds.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function paidTotalsByDebt(payments) {
  const totals = new Map();

  for (const payment of payments) {
    if (
      !isRecord(payment) ||
      typeof payment.expenseId !== 'string' ||
      !isNonEmptyName(payment.from) ||
      !isNonEmptyName(payment.to) ||
      !Number.isSafeInteger(payment.amountCents) ||
      payment.amountCents <= 0
    ) {
      continue;
    }

    const key = paymentKey(payment.expenseId, payment.from, payment.to);
    totals.set(key, (totals.get(key) ?? 0) + payment.amountCents);
  }

  return totals;
}

function parsePaymentAmount(input) {
  if (isRecord(input) && input.amountCents !== undefined) {
    if (
      Number.isSafeInteger(input.amountCents) &&
      input.amountCents > 0
    ) {
      return { ok: true, cents: input.amountCents };
    }

    return { ok: false, error: 'Enter a payment greater than $0.00.' };
  }

  const parsed = parseAmountToCents(isRecord(input) ? input.amount : undefined);

  if (!parsed.ok) {
    return parsed;
  }

  if (parsed.cents <= 0) {
    return { ok: false, error: 'Enter a payment greater than $0.00.' };
  }

  return parsed;
}

function findExpense(expenses, expenseId) {
  return expenses.find(
    (expense) => isRecord(expense) && expense.id === expenseId,
  );
}

/**
 * Calculate direct, expense-specific obligations. Each participant (except the
 * payer) owes the payer their allocated share for that expense.
 *
 * @param {string[]} roommates
 * @param {object[]} expenses
 * @param {object[]} [payments]
 * @returns {Array<{ expenseId: string, description: string, from: string, to: string, amountCents: number, paidCents: number, outstandingCents: number, createdAt: number }>}
 */
export function calculateExpenseDebts(roommates, expenses, payments = []) {
  if (!Array.isArray(roommates) || !Array.isArray(expenses)) {
    throw new TypeError('roommates and expenses must be arrays.');
  }

  if (!Array.isArray(payments)) {
    throw new TypeError('payments must be an array.');
  }

  const paidTotals = paidTotalsByDebt(payments);
  const debts = [];

  for (const expense of expenses) {
    if (!isRecord(expense)) {
      continue;
    }

    for (const share of calculateExpenseShares(expense)) {
      if (share.name === expense.payer || share.amountCents <= 0) {
        continue;
      }

      const key = paymentKey(expense.id, share.name, expense.payer);
      const paidCents = paidTotals.get(key) ?? 0;

      debts.push({
        expenseId: expense.id,
        description: expense.description,
        from: share.name,
        to: expense.payer,
        amountCents: share.amountCents,
        paidCents,
        outstandingCents: Math.max(0, share.amountCents - paidCents),
        createdAt: expense.createdAt,
      });
    }
  }

  return debts.sort(
    (a, b) =>
      b.createdAt - a.createdAt ||
      compareNames(a.expenseId, b.expenseId) ||
      compareNames(a.from, b.from),
  );
}

/**
 * Check whether an expense has any recorded payments.
 *
 * @param {object[]} payments
 * @param {string} expenseId
 * @returns {boolean}
 */
export function expenseHasPayments(payments, expenseId) {
  return (
    Array.isArray(payments) &&
    payments.some(
      (payment) => isRecord(payment) && payment.expenseId === expenseId,
    )
  );
}

/**
 * Return a newest-first copy of the payment history.
 *
 * @param {object[]} payments
 * @returns {object[]}
 */
export function sortPaymentsNewestFirst(payments) {
  if (!Array.isArray(payments)) {
    return [];
  }

  return [...payments].sort((a, b) => {
    const aCreated =
      isRecord(a) && Number.isSafeInteger(a.createdAt) ? a.createdAt : 0;
    const bCreated =
      isRecord(b) && Number.isSafeInteger(b.createdAt) ? b.createdAt : 0;

    if (aCreated !== bCreated) {
      return bCreated - aCreated;
    }

    const aId = isRecord(a) && typeof a.id === 'string' ? a.id : '';
    const bId = isRecord(b) && typeof b.id === 'string' ? b.id : '';

    return compareNames(aId, bId);
  });
}

/**
 * Validate and append a repayment without mutating the supplied history.
 * Expense-specific payments are capped at the current outstanding amount.
 *
 * @param {object[]} payments
 * @param {{ expenseId?: string, from?: unknown, to?: unknown, amount?: unknown, amountCents?: unknown }} input
 * @param {{ roommates: string[], expenses: object[] }} context
 * @param {{ now?: number }} [options]
 * @returns {{ ok: true, payment: object, payments: object[] } | { ok: false, error: string }}
 */
export function addPayment(payments, input, context, options = {}) {
  if (
    !Array.isArray(payments) ||
    !isRecord(input) ||
    !isRecord(context) ||
    !Array.isArray(context.roommates) ||
    !Array.isArray(context.expenses)
  ) {
    return { ok: false, error: 'Could not record the payment.' };
  }

  const from = typeof input.from === 'string' ? input.from.trim() : '';
  const to = typeof input.to === 'string' ? input.to.trim() : '';
  const roommates = new Set(context.roommates);

  if (!roommates.has(from) || !roommates.has(to)) {
    return { ok: false, error: 'Choose roommates from the list.' };
  }

  if (from === to) {
    return { ok: false, error: 'Payer and recipient must be different.' };
  }

  const amount = parsePaymentAmount(input);

  if (!amount.ok) {
    return { ok: false, error: amount.error };
  }

  if (
    input.expenseId !== undefined &&
    input.expenseId !== null &&
    typeof input.expenseId !== 'string'
  ) {
    return { ok: false, error: 'The related expense is invalid.' };
  }

  const expenseId =
    typeof input.expenseId === 'string' && input.expenseId.trim() !== ''
      ? input.expenseId.trim()
      : null;
  let expense = null;

  if (expenseId !== null) {
    expense = findExpense(context.expenses, expenseId);

    if (!expense) {
      return { ok: false, error: 'The related expense no longer exists.' };
    }

    if (to !== expense.payer) {
      return {
        ok: false,
        error: 'Expense payments must go to the person who paid.',
      };
    }

    const debt = calculateExpenseDebts(
      context.roommates,
      context.expenses,
      payments,
    ).find(
      (entry) =>
        entry.expenseId === expenseId &&
        entry.from === from &&
        entry.to === to,
    );

    if (!debt || debt.outstandingCents <= 0) {
      return { ok: false, error: 'That expense debt is already settled.' };
    }

    if (amount.cents > debt.outstandingCents) {
      return {
        ok: false,
        error: `Payment exceeds the outstanding debt of ${formatCents(
          debt.outstandingCents,
        )}.`,
      };
    }
  }

  const requestedNow = isRecord(options) ? options.now : undefined;
  const createdAt =
    Number.isSafeInteger(requestedNow) && requestedNow >= 0
      ? requestedNow
      : Date.now();

  const candidate = {
    id: nextPaymentId(payments, createdAt),
    from,
    to,
    amountCents: amount.cents,
    createdAt,
    ...(expenseId === null ? {} : { expenseId }),
  };

  if (hasRecentDuplicatePayment(payments, candidate)) {
    return { ok: false, error: 'This payment has already been recorded.' };
  }

  return {
    ok: true,
    payment: candidate,
    payments: [...payments, candidate],
  };
}

/**
 * Remove a payment by id without mutating the supplied history.
 *
 * @param {object[]} payments
 * @param {unknown} paymentId
 * @returns {object[]}
 */
export function deletePayment(payments, paymentId) {
  if (!Array.isArray(payments) || typeof paymentId !== 'string') {
    return payments;
  }

  return payments.filter(
    (payment) => !isRecord(payment) || payment.id !== paymentId,
  );
}

/**
 * Normalize persisted payments, dropping malformed, duplicate, orphaned, or
 * overpaying records.
 *
 * @param {unknown} value
 * @param {{ roommates?: string[], expenses?: object[] }} [context]
 * @returns {object[]}
 */
export function normalizePayments(value, context = {}) {
  if (!Array.isArray(value)) {
    return [];
  }

  const roommates = new Set(
    Array.isArray(context.roommates) ? context.roommates : [],
  );
  const expenses = Array.isArray(context.expenses) ? context.expenses : [];
  const accepted = [];
  const usedIds = new Set();
  const seenSignatures = new Set();

  value.forEach((entry, index) => {
    if (!isRecord(entry)) {
      return;
    }

    const from = typeof entry.from === 'string' ? entry.from.trim() : '';
    const to = typeof entry.to === 'string' ? entry.to.trim() : '';

    if (
      !roommates.has(from) ||
      !roommates.has(to) ||
      from === to ||
      !Number.isSafeInteger(entry.amountCents) ||
      entry.amountCents <= 0
    ) {
      return;
    }

    if (
      entry.expenseId !== undefined &&
      entry.expenseId !== null &&
      typeof entry.expenseId !== 'string'
    ) {
      return;
    }

    const expenseId =
      typeof entry.expenseId === 'string' && entry.expenseId.trim() !== ''
        ? entry.expenseId.trim()
        : null;

    if (expenseId !== null) {
      const expense = findExpense(expenses, expenseId);

      if (!expense || expense.payer !== to) {
        return;
      }

      const share = calculateExpenseShares(expense).find(
        (allocation) => allocation.name === from,
      );
      const paidCents = accepted
        .filter(
          (payment) =>
            payment.expenseId === expenseId &&
            payment.from === from &&
            payment.to === to,
        )
        .reduce((total, payment) => total + payment.amountCents, 0);

      if (
        !share ||
        share.amountCents <= 0 ||
        entry.amountCents > share.amountCents - paidCents
      ) {
        return;
      }
    }

    const createdAt = normalizeTimestamp(entry.createdAt);
    const candidate = {
      id: '',
      from,
      to,
      amountCents: entry.amountCents,
      createdAt,
      ...(expenseId === null ? {} : { expenseId }),
    };

    if (seenSignatures.has(paymentSignature(candidate))) {
      return;
    }

    const rawId = typeof entry.id === 'string' ? entry.id.trim() : '';
    const id = uniquePaymentId(rawId, index, usedIds);

    usedIds.add(id);
    seenSignatures.add(paymentSignature(candidate));
    accepted.push({ ...candidate, id });
  });

  return accepted;
}
