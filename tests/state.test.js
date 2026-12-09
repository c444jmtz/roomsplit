import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateNetBalances } from '../js/logic.js';
import { DATA_VERSION } from '../js/storage.js';
import {
  addExpense,
  addRoommate,
  deleteExpense,
  sortExpensesNewestFirst,
} from '../js/state.js';

const statePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../js/state.js',
);

function createState(roommates = ['Alex', 'Sam'], expenses = []) {
  return {
    version: DATA_VERSION,
    roommates,
    expenses,
  };
}

function createExpense(overrides = {}) {
  return {
    id: 'expense-1',
    description: 'Groceries',
    amountCents: 1000,
    payer: 'Alex',
    participants: ['Alex', 'Sam'],
    createdAt: 1,
    ...overrides,
  };
}

const VALID_EXPENSE_INPUT = {
  description: 'Groceries',
  amount: '10.00',
  payer: 'Alex',
  participants: ['Alex', 'Sam'],
};

test('state module stays DOM-free', async () => {
  const source = await readFile(statePath, 'utf8');

  assert.doesNotMatch(
    source,
    /\b(?:document|window|localStorage|sessionStorage)\b/,
  );
});

test('addRoommate trims names, appends, and does not mutate the input', () => {
  const state = createState();
  const result = addRoommate(state, '  Jordan  ');

  assert.equal(result.ok, true);
  assert.equal(result.name, 'Jordan');
  assert.deepEqual(result.state.roommates, ['Alex', 'Sam', 'Jordan']);
  assert.deepEqual(state.roommates, ['Alex', 'Sam']);
  assert.equal(result.state.version, DATA_VERSION);
});

test('addRoommate rejects empty, non-string, and duplicate names', () => {
  const state = createState();

  for (const value of ['', '   ', null, undefined, 42]) {
    const result = addRoommate(state, value);

    assert.equal(result.ok, false);
    assert.equal(result.field, 'name');
    assert.match(result.error, /Enter a roommate name/);
  }

  for (const value of ['Alex', ' alex ', '  ALEX ']) {
    const result = addRoommate(state, value);

    assert.equal(result.ok, false);
    assert.equal(result.field, 'name');
    assert.match(result.error, /already on the list/);
  }
});

test('addExpense validates every user-controlled field', () => {
  const state = createState();
  const cases = [
    [{ ...VALID_EXPENSE_INPUT, description: '   ' }, 'description'],
    [{ ...VALID_EXPENSE_INPUT, amount: '' }, 'amount'],
    [{ ...VALID_EXPENSE_INPUT, amount: 'abc' }, 'amount'],
    [{ ...VALID_EXPENSE_INPUT, amount: '-5.00' }, 'amount'],
    [{ ...VALID_EXPENSE_INPUT, amount: '0' }, 'amount'],
    [{ ...VALID_EXPENSE_INPUT, payer: 'Ghost' }, 'payer'],
    [{ ...VALID_EXPENSE_INPUT, participants: [] }, 'participants'],
    [
      { ...VALID_EXPENSE_INPUT, participants: ['Alex', 'Ghost'] },
      'participants',
    ],
    [{ ...VALID_EXPENSE_INPUT, participants: 'Alex' }, 'participants'],
    [{ ...VALID_EXPENSE_INPUT, participants: ['Alex', 42] }, 'participants'],
  ];

  for (const [input, expectedField] of cases) {
    const result = addExpense(state, input, { now: 1 });

    assert.equal(result.ok, false);
    assert.equal(result.field, expectedField);
    assert.equal(typeof result.error, 'string');
    assert.notEqual(result.error, '');
  }

  assert.deepEqual(state.expenses, []);
});

test('addExpense records normalized integer cents without mutating state', () => {
  const state = createState();
  const result = addExpense(
    state,
    {
      description: '  Groceries  ',
      amount: '$12.34',
      payer: ' Alex ',
      participants: [' Sam ', 'Alex', 'Sam'],
    },
    { now: 1700000000000 },
  );

  assert.equal(result.ok, true);
  assert.deepEqual(result.expense, {
    id: 'expense-1700000000000',
    description: 'Groceries',
    amountCents: 1234,
    payer: 'Alex',
    participants: ['Sam', 'Alex'],
    createdAt: 1700000000000,
  });
  assert.deepEqual(result.state.expenses, [result.expense]);
  assert.deepEqual(state.expenses, []);
  assert.equal(result.state.version, DATA_VERSION);
});

test('addExpense generates unique ids for expenses created at the same time', () => {
  const state = createState();
  const first = addExpense(state, VALID_EXPENSE_INPUT, { now: 123 });
  const second = addExpense(first.state, VALID_EXPENSE_INPUT, { now: 123 });

  assert.equal(first.expense.id, 'expense-123');
  assert.equal(second.expense.id, 'expense-123-2');
  assert.notEqual(first.expense.id, second.expense.id);
});

test('expenses added through the state module feed the balance calculation', () => {
  let state = createState([]);

  for (const name of ['Alex', 'Sam', 'Jordan']) {
    const result = addRoommate(state, name);

    assert.equal(result.ok, true);
    state = result.state;
  }

  const result = addExpense(
    state,
    {
      description: 'Dinner',
      amount: '10.00',
      payer: 'Alex',
      participants: ['Alex', 'Sam', 'Jordan'],
    },
    { now: 1 },
  );

  assert.equal(result.ok, true);
  assert.deepEqual(
    calculateNetBalances(result.state.roommates, result.state.expenses),
    [
      { name: 'Alex', balanceCents: 666 },
      { name: 'Jordan', balanceCents: -333 },
      { name: 'Sam', balanceCents: -333 },
    ],
  );
});

test('deleteExpense removes only the matching expense and keeps balances current', () => {
  let state = createState();

  const first = addExpense(
    state,
    { ...VALID_EXPENSE_INPUT, amount: '10.00' },
    { now: 1 },
  );
  const second = addExpense(
    first.state,
    {
      description: 'Internet',
      amount: '6.00',
      payer: 'Sam',
      participants: ['Alex', 'Sam'],
    },
    { now: 2 },
  );

  assert.deepEqual(
    calculateNetBalances(second.state.roommates, second.state.expenses),
    [
      { name: 'Alex', balanceCents: 200 },
      { name: 'Sam', balanceCents: -200 },
    ],
  );

  const afterDelete = deleteExpense(second.state, second.expense.id);

  assert.deepEqual(afterDelete.expenses, [first.expense]);
  assert.deepEqual(second.state.expenses, [first.expense, second.expense]);
  assert.deepEqual(
    calculateNetBalances(afterDelete.roommates, afterDelete.expenses),
    [
      { name: 'Alex', balanceCents: 500 },
      { name: 'Sam', balanceCents: -500 },
    ],
  );

  assert.deepEqual(
    deleteExpense(second.state, 'missing-id').expenses,
    second.state.expenses,
  );
});

test('sortExpensesNewestFirst orders by timestamp then id', () => {
  const expenses = [
    createExpense({ id: 'b', createdAt: 2 }),
    createExpense({ id: 'old', createdAt: 1 }),
    createExpense({ id: 'a', createdAt: 2 }),
  ];

  assert.deepEqual(
    sortExpensesNewestFirst(expenses).map((expense) => expense.id),
    ['a', 'b', 'old'],
  );
  assert.deepEqual(
    expenses.map((expense) => expense.id),
    ['b', 'old', 'a'],
  );
  assert.deepEqual(sortExpensesNewestFirst(null), []);
});

test('state operations fail safely when given malformed states', () => {
  assert.equal(addRoommate(null, 'Alex').ok, false);
  assert.equal(addRoommate({ version: DATA_VERSION }, 'Alex').ok, false);
  assert.equal(addExpense(null, VALID_EXPENSE_INPUT).ok, false);
  assert.equal(
    addExpense({ version: DATA_VERSION, roommates: [] }, VALID_EXPENSE_INPUT)
      .ok,
    false,
  );
  assert.equal(deleteExpense(null, 'expense-1'), null);
});
