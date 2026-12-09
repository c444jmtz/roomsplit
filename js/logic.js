const AMOUNT_FORMAT_ERROR = 'Enter a valid amount like 12.34.';

function compareNames(a, b) {
  // Compare by code unit so remainder allocation is stable across environments.
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function isNonEmptyName(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Parse user-entered money into integer cents.
 * Accepts values such as "12.34", "$12.34", "12", ".50", and "1,234.56".
 *
 * @param {string | number} raw
 * @returns {{ ok: true, cents: number } | { ok: false, error: string }}
 */
export function parseAmountToCents(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return { ok: false, error: 'Enter an amount.' };
  }

  const text = String(raw).trim();

  if (text === '') {
    return { ok: false, error: 'Enter an amount.' };
  }

  const match =
    /^(?:\$)?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|\.\d{1,2})$/.exec(
      text,
    );

  if (!match) {
    return { ok: false, error: AMOUNT_FORMAT_ERROR };
  }

  const [wholePart, fractionPart = ''] = match[1]
    .replace(/,/g, '')
    .split('.');
  const whole = Number(wholePart || '0');
  const fraction = Number(fractionPart.padEnd(2, '0'));
  const cents = whole * 100 + fraction;

  if (!Number.isSafeInteger(cents)) {
    return { ok: false, error: 'Amount is too large.' };
  }

  return { ok: true, cents };
}

/**
 * Format integer cents as a single-currency dollar amount.
 *
 * @param {number} cents
 * @returns {string}
 */
export function formatCents(cents) {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError('cents must be a safe integer.');
  }

  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const dollars = Math.floor(absolute / 100);
  const remainder = String(absolute % 100).padStart(2, '0');

  return `${sign}$${dollars}.${remainder}`;
}

/**
 * Split an amount equally, assigning any leftover cents to the first
 * participants in sorted name order.
 *
 * @param {number} amountCents
 * @param {string[]} participantNames
 * @returns {Array<{ name: string, amountCents: number }>}
 */
export function splitEqual(amountCents, participantNames) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError('amountCents must be a non-negative safe integer.');
  }

  if (!Array.isArray(participantNames) || participantNames.length === 0) {
    throw new TypeError('participantNames must be a non-empty array.');
  }

  const seen = new Set();

  for (const name of participantNames) {
    if (!isNonEmptyName(name)) {
      throw new TypeError('participant names must be non-empty strings.');
    }

    if (seen.has(name)) {
      throw new TypeError(`duplicate participant name: ${name}`);
    }

    seen.add(name);
  }

  const sortedNames = [...participantNames].sort(compareNames);
  const baseShare = Math.floor(amountCents / sortedNames.length);
  const remainder = amountCents % sortedNames.length;

  return sortedNames.map((name, index) => ({
    name,
    amountCents: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Return the per-person shares for an expense. Expenses without split data are
 * treated as equal splits so previously saved data keeps working.
 *
 * @param {{ amountCents: number, payer: string, participants: string[], split?: object }} expense
 * @returns {Array<{ name: string, amountCents: number }>}
 */
export function calculateExpenseShares(expense) {
  if (!expense || typeof expense !== 'object') {
    throw new TypeError('expense must be an object.');
  }

  if (
    !Number.isSafeInteger(expense.amountCents) ||
    expense.amountCents < 0
  ) {
    throw new RangeError('expense amountCents must be a non-negative safe integer.');
  }

  if (
    !expense.split ||
    expense.split.mode === 'equal'
  ) {
    return splitEqual(expense.amountCents, expense.participants);
  }

  if (
    expense.split.mode !== 'custom' &&
    expense.split.mode !== 'percentage'
  ) {
    throw new TypeError('expense has an unknown split mode.');
  }

  if (!Array.isArray(expense.split.allocations)) {
    throw new TypeError('expense split allocations must be an array.');
  }

  if (!Array.isArray(expense.participants) || expense.participants.length === 0) {
    throw new TypeError('participantNames must be a non-empty array.');
  }

  const participantSet = new Set();

  for (const name of expense.participants) {
    if (!isNonEmptyName(name)) {
      throw new TypeError('participant names must be non-empty strings.');
    }

    if (participantSet.has(name)) {
      throw new TypeError(`duplicate participant name: ${name}`);
    }

    participantSet.add(name);
  }

  const allocations = expense.split.allocations.map((entry) => {
    if (!entry || typeof entry !== 'object') {
      throw new TypeError('split allocations must be objects.');
    }

    if (!isNonEmptyName(entry.name) || !participantSet.has(entry.name)) {
      throw new TypeError('split allocation references an unknown participant.');
    }

    if (
      !Number.isSafeInteger(entry.amountCents) ||
      entry.amountCents < 0
    ) {
      throw new RangeError(
        'split allocation amountCents must be a non-negative safe integer.',
      );
    }

    return { name: entry.name, amountCents: entry.amountCents };
  });

  if (allocations.length !== expense.participants.length) {
    throw new TypeError('split allocations must cover every participant.');
  }

  const seen = new Set();
  let totalCents = 0;

  for (const allocation of allocations) {
    if (seen.has(allocation.name)) {
      throw new TypeError(`duplicate split allocation: ${allocation.name}`);
    }

    seen.add(allocation.name);
    totalCents += allocation.amountCents;
  }

  if (totalCents !== expense.amountCents) {
    throw new RangeError('split allocations must equal the expense amount.');
  }

  return allocations;
}

/**
 * Calculate each person's net balance from paid expenses and recorded payments.
 * A positive balance means the person is owed money; a negative balance means
 * they owe money.
 *
 * @param {string[]} roommateNames
 * @param {Array<{ amountCents: number, payer: string, participants: string[], split?: object }>} expenses
 * @param {Array<{ from: string, to: string, amountCents: number }>} [payments]
 * @returns {Array<{ name: string, balanceCents: number }>}
 */
export function calculateNetBalances(roommateNames, expenses, payments = []) {
  if (!Array.isArray(roommateNames)) {
    throw new TypeError('roommateNames must be an array.');
  }

  if (!Array.isArray(expenses)) {
    throw new TypeError('expenses must be an array.');
  }

  if (!Array.isArray(payments)) {
    throw new TypeError('payments must be an array.');
  }

  const balances = new Map();

  for (const name of roommateNames) {
    if (!isNonEmptyName(name)) {
      throw new TypeError('roommate names must be non-empty strings.');
    }

    if (balances.has(name)) {
      throw new TypeError(`duplicate roommate name: ${name}`);
    }

    balances.set(name, 0);
  }

  expenses.forEach((expense, index) => {
    if (!expense || typeof expense !== 'object') {
      throw new TypeError(`expense ${index} must be an object.`);
    }

    const { amountCents, payer } = expense;

    if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
      throw new RangeError(
        `expense ${index} amountCents must be a non-negative safe integer.`,
      );
    }

    if (!balances.has(payer)) {
      throw new TypeError(`expense ${index} has an unknown payer: ${payer}`);
    }

    balances.set(payer, balances.get(payer) + amountCents);

    for (const share of calculateExpenseShares(expense)) {
      if (!balances.has(share.name)) {
        throw new TypeError(
          `expense ${index} has an unknown participant: ${share.name}`,
        );
      }

      balances.set(share.name, balances.get(share.name) - share.amountCents);
    }
  });

  payments.forEach((payment, index) => {
    if (!payment || typeof payment !== 'object') {
      throw new TypeError(`payment ${index} must be an object.`);
    }

    if (!isNonEmptyName(payment.from) || !isNonEmptyName(payment.to)) {
      throw new TypeError(`payment ${index} must name both roommates.`);
    }

    if (!balances.has(payment.from)) {
      throw new TypeError(
        `payment ${index} has an unknown payer: ${payment.from}`,
      );
    }

    if (!balances.has(payment.to)) {
      throw new TypeError(
        `payment ${index} has an unknown recipient: ${payment.to}`,
      );
    }

    if (payment.from === payment.to) {
      throw new TypeError(`payment ${index} must have different roommates.`);
    }

    if (
      !Number.isSafeInteger(payment.amountCents) ||
      payment.amountCents <= 0
    ) {
      throw new RangeError(
        `payment ${index} amountCents must be a positive safe integer.`,
      );
    }

    balances.set(payment.from, balances.get(payment.from) + payment.amountCents);
    balances.set(payment.to, balances.get(payment.to) - payment.amountCents);
  });

  return [...balances.keys()]
    .sort(compareNames)
    .map((name) => ({ name, balanceCents: balances.get(name) }));
}

/**
 * Simplify net balances into a deterministic list of payments.
 *
 * @param {Array<{ name: string, balanceCents: number }>} balances
 * @returns {Array<{ from: string, to: string, amountCents: number }>}
 */
export function calculateSettlement(balances) {
  if (!Array.isArray(balances)) {
    throw new TypeError('balances must be an array.');
  }

  const seen = new Set();
  const normalized = balances.map((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      throw new TypeError(`balance ${index} must be an object.`);
    }

    if (!isNonEmptyName(entry.name)) {
      throw new TypeError(`balance ${index} name must be a non-empty string.`);
    }

    if (!Number.isSafeInteger(entry.balanceCents)) {
      throw new TypeError(`balance ${index} must use integer cents.`);
    }

    if (seen.has(entry.name)) {
      throw new TypeError(`duplicate balance name: ${entry.name}`);
    }

    seen.add(entry.name);

    return { name: entry.name, balanceCents: entry.balanceCents };
  });

  const totalCents = normalized.reduce(
    (total, entry) => total + entry.balanceCents,
    0,
  );

  if (totalCents !== 0) {
    throw new RangeError('balances must sum to zero.');
  }

  const debtors = normalized
    .filter((entry) => entry.balanceCents < 0)
    .sort(
      (a, b) =>
        a.balanceCents - b.balanceCents || compareNames(a.name, b.name),
    );
  const creditors = normalized
    .filter((entry) => entry.balanceCents > 0)
    .sort(
      (a, b) =>
        b.balanceCents - a.balanceCents || compareNames(a.name, b.name),
    );

  const payments = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (
    debtorIndex < debtors.length &&
    creditorIndex < creditors.length
  ) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountCents = Math.min(
      Math.abs(debtor.balanceCents),
      creditor.balanceCents,
    );

    payments.push({
      from: debtor.name,
      to: creditor.name,
      amountCents,
    });

    debtor.balanceCents += amountCents;
    creditor.balanceCents -= amountCents;

    if (debtor.balanceCents === 0) {
      debtorIndex += 1;
    }

    if (creditor.balanceCents === 0) {
      creditorIndex += 1;
    }
  }

  return payments;
}
