import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNetBalances,
  calculateSettlement,
} from '../js/logic.js';
import {
  addPayment,
  calculateExpenseDebts,
  deletePayment,
  expenseHasPayments,
  normalizePayments,
  sortPaymentsNewestFirst,
} from '../js/payments.js';
import { deleteExpense, updateExpenseSplit } from '../js/state.js';
import {
  DATA_VERSION,
  loadState,
  normalizeState,
  parseState,
  saveState,
  serializeState,
} from '../js/storage.js';

const ROOMMATES = ['Alex', 'Sam', 'Jordan'];

function createRentExpense() {
  return {
    id: 'rent-1',
    description: 'Rent',
    amountCents: 444000,
    payer: 'Alex',
    participants: [...ROOMMATES],
    createdAt: 1,
    split: {
      mode: 'custom',
      allocations: [
        { name: 'Alex', amountCents: 160000 },
        { name: 'Sam', amountCents: 150000 },
        { name: 'Jordan', amountCents: 134000 },
      ],
    },
  };
}

function createState(expenses = [createRentExpense()], payments = []) {
  return {
    version: DATA_VERSION,
    roommates: [...ROOMMATES],
    expenses,
    payments,
  };
}

test('expense-specific debts come from each participant allocation', () => {
  const debts = calculateExpenseDebts(
    ROOMMATES,
    [createRentExpense()],
    [],
  );

  const byFrom = new Map(debts.map((debt) => [debt.from, debt]));

  assert.equal(debts.length, 2);
  assert.deepEqual(byFrom.get('Sam'), {
    expenseId: 'rent-1',
    description: 'Rent',
    from: 'Sam',
    to: 'Alex',
    amountCents: 150000,
    paidCents: 0,
    outstandingCents: 150000,
    createdAt: 1,
  });
  assert.equal(byFrom.get('Jordan').outstandingCents, 134000);
});

test('partial and full repayments reduce only the selected debt', () => {
  const expense = createRentExpense();
  const partial = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 1 },
  );

  assert.equal(partial.ok, true);
  let debts = calculateExpenseDebts(ROOMMATES, [expense], partial.payments);

  assert.equal(
    debts.find((debt) => debt.from === 'Sam').outstandingCents,
    100000,
  );
  assert.equal(
    debts.find((debt) => debt.from === 'Jordan').outstandingCents,
    134000,
  );

  const final = addPayment(
    partial.payments,
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '1000.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 2 },
  );

  assert.equal(final.ok, true);
  debts = calculateExpenseDebts(ROOMMATES, [expense], final.payments);

  assert.equal(
    debts.find((debt) => debt.from === 'Sam').outstandingCents,
    0,
  );
  assert.equal(
    debts.find((debt) => debt.from === 'Jordan').outstandingCents,
    134000,
  );
});

test('payments cannot exceed the debt or be recorded twice', () => {
  const expense = createRentExpense();
  const overpay = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '1500.01',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 1 },
  );

  assert.equal(overpay.ok, false);
  assert.match(overpay.error, /exceeds the outstanding debt/);

  const first = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 2 },
  );
  const duplicate = addPayment(
    first.payments,
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 2 },
  );

  const duplicateLater = addPayment(
    first.payments,
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 3 },
  );

  const repeatOutsideWindow = addPayment(
    first.payments,
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 20_000 },
  );

  assert.equal(first.ok, true);
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /already been recorded/);
  assert.equal(duplicateLater.ok, false);
  assert.match(duplicateLater.error, /already been recorded/);
  assert.equal(repeatOutsideWindow.ok, true);
});

test('deleting a payment restores the outstanding debt', () => {
  const expense = createRentExpense();
  const created = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Jordan',
      to: 'Alex',
      amount: '1340.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 1 },
  );
  const reversed = deletePayment(created.payments, created.payment.id);
  const debts = calculateExpenseDebts(ROOMMATES, [expense], reversed);

  assert.equal(reversed.length, 0);
  assert.equal(
    debts.find((debt) => debt.from === 'Jordan').outstandingCents,
    134000,
  );
});

test('repayments update net settlement without changing unrelated debt', () => {
  const expense = createRentExpense();
  const created = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '1500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 1 },
  );
  const balances = calculateNetBalances(
    ROOMMATES,
    [expense],
    created.payments,
  );
  const debts = calculateExpenseDebts(ROOMMATES, [expense], created.payments);

  assert.deepEqual(balances, [
    { name: 'Alex', balanceCents: 134000 },
    { name: 'Jordan', balanceCents: -134000 },
    { name: 'Sam', balanceCents: 0 },
  ]);
  assert.deepEqual(calculateSettlement(balances), [
    { from: 'Jordan', to: 'Alex', amountCents: 134000 },
  ]);
  assert.equal(
    debts.find((debt) => debt.from === 'Sam').outstandingCents,
    0,
  );
  assert.equal(
    debts.find((debt) => debt.from === 'Jordan').outstandingCents,
    134000,
  );
});

test('settled expenses cannot be deleted or have their split edited', () => {
  const expense = createRentExpense();
  const created = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '10.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 1 },
  );
  const state = createState([expense], created.payments);

  assert.equal(expenseHasPayments(state.payments, expense.id), true);
  assert.equal(deleteExpense(state, expense.id), state);

  const edited = updateExpenseSplit(state, expense.id, {
    mode: 'equal',
  });

  assert.equal(edited.ok, false);
  assert.match(edited.error, /recorded payments/);
});

test('payment history sorts newest first and storage migration is backward compatible', () => {
  const legacy = normalizeState({
    version: DATA_VERSION,
    roommates: [...ROOMMATES],
    expenses: [
      {
        id: 'old',
        description: 'Old equal expense',
        amountCents: 1000,
        payer: 'Alex',
        participants: ['Alex', 'Sam'],
        createdAt: 1,
      },
    ],
  });

  assert.equal(Object.hasOwn(legacy, 'payments'), false);
  assert.equal(Object.hasOwn(legacy.expenses[0], 'split'), false);

  const migrated = normalizeState({
    ...createState(),
    payments: [
      {
        id: 'payment-2',
        expenseId: 'rent-1',
        from: 'Sam',
        to: 'Alex',
        amountCents: 50000,
        createdAt: 2,
      },
      {
        id: 'payment-1',
        expenseId: 'rent-1',
        from: 'Sam',
        to: 'Alex',
        amountCents: 150000,
        createdAt: 1,
      },
      {
        id: 'overpay',
        expenseId: 'rent-1',
        from: 'Jordan',
        to: 'Alex',
        amountCents: 999999,
        createdAt: 3,
      },
      {
        id: 'orphan',
        expenseId: 'missing',
        from: 'Jordan',
        to: 'Alex',
        amountCents: 100,
        createdAt: 4,
      },
    ],
  });

  assert.equal(migrated.payments.length, 1);
  assert.equal(migrated.payments[0].amountCents, 50000);
  assert.deepEqual(
    sortPaymentsNewestFirst([...migrated.payments, { ...migrated.payments[0], id: 'z', createdAt: 3 }]).map(
      (payment) => payment.id,
    ),
    ['z', 'payment-2'],
  );
  assert.deepEqual(parseState(serializeState(migrated)), migrated);
});

test('payments persist through the localStorage helpers', () => {
  const expense = createRentExpense();
  const created = addPayment(
    [],
    {
      expenseId: expense.id,
      from: 'Sam',
      to: 'Alex',
      amount: '500.00',
    },
    { roommates: ROOMMATES, expenses: [expense] },
    { now: 1 },
  );
  const state = createState([expense], created.payments);
  const items = new Map();
  const storage = {
    getItem(key) {
      return items.has(key) ? items.get(key) : null;
    },
    setItem(key, value) {
      items.set(key, String(value));
    },
    removeItem(key) {
      items.delete(key);
    },
  };

  assert.equal(saveState(state, storage), true);
  assert.deepEqual(loadState(storage), state);
});

test('normalizePayments repairs duplicate ids and drops invalid records', () => {
  const payments = normalizePayments(
    [
      {
        id: 'same',
        expenseId: 'rent-1',
        from: 'Sam',
        to: 'Alex',
        amountCents: 10000,
        createdAt: 1,
      },
      {
        id: 'same',
        expenseId: 'rent-1',
        from: 'Jordan',
        to: 'Alex',
        amountCents: 10000,
        createdAt: 2,
      },
      {
        id: 'bad',
        expenseId: 'rent-1',
        from: 'Sam',
        to: 'Jordan',
        amountCents: 100,
        createdAt: 3,
      },
    ],
    { roommates: ROOMMATES, expenses: [createRentExpense()] },
  );

  assert.deepEqual(
    payments.map((payment) => payment.id),
    ['same', 'payment-2'],
  );
});
