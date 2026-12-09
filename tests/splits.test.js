import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateExpenseShares } from '../js/logic.js';
import {
  SPLIT_MODES,
  calculatePercentagePreviewCents,
  createExpenseSplit,
  formatBasisPoints,
  normalizeStoredSplit,
  parsePercentageToBasisPoints,
  splitCustom,
  splitPercentage,
} from '../js/splits.js';
import { addExpense, updateExpenseSplit } from '../js/state.js';
import { DATA_VERSION, normalizeState } from '../js/storage.js';

const ROOMMATES = ['Alex', 'Sam', 'Jordan'];

function createState() {
  return {
    version: DATA_VERSION,
    roommates: [...ROOMMATES],
    expenses: [],
  };
}

test('split modes are explicit and equal remains supported', () => {
  assert.deepEqual(SPLIT_MODES, ['equal', 'custom', 'percentage']);
  assert.deepEqual(createExpenseSplit('equal', 1000, ROOMMATES), {
    ok: true,
    split: null,
  });
});

test('$4,440 rent splits into $1,600, $1,500, and $1,340 exactly', () => {
  const result = splitCustom(444000, ROOMMATES, {
    Alex: '1600.00',
    Sam: '1500.00',
    Jordan: '1340.00',
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.allocations, [
    { name: 'Alex', amountCents: 160000 },
    { name: 'Sam', amountCents: 150000 },
    { name: 'Jordan', amountCents: 134000 },
  ]);
  assert.equal(
    result.allocations.reduce((total, share) => total + share.amountCents, 0),
    444000,
  );
});

test('custom splits reject invalid amounts and totals that do not match', () => {
  const short = splitCustom(1000, ['Alex', 'Sam'], {
    Alex: '4.00',
    Sam: '5.00',
  });
  const over = splitCustom(1000, ['Alex', 'Sam'], {
    Alex: '6.00',
    Sam: '5.00',
  });
  const invalid = splitCustom(1000, ['Alex', 'Sam'], {
    Alex: 'abc',
    Sam: '5.00',
  });

  assert.equal(short.ok, false);
  assert.match(short.error, /Add \$1\.00/);
  assert.equal(over.ok, false);
  assert.match(over.error, /Remove \$1\.00/);
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /valid amount for Alex/);
});

test('percentage parsing uses basis points and rejects invalid values', () => {
  assert.deepEqual(parsePercentageToBasisPoints('33.33'), {
    ok: true,
    basisPoints: 3333,
  });
  assert.deepEqual(parsePercentageToBasisPoints('.5'), {
    ok: true,
    basisPoints: 50,
  });
  assert.equal(formatBasisPoints(3333), '33.33');
  assert.equal(parsePercentageToBasisPoints('100.01').ok, false);
  assert.equal(parsePercentageToBasisPoints('33.333').ok, false);
  assert.equal(parsePercentageToBasisPoints('-1').ok, false);
});

test('percentage splits total 100% and allocate every cent deterministically', () => {
  const result = splitPercentage(101, ROOMMATES, {
    Alex: '33.33',
    Sam: '33.33',
    Jordan: '33.34',
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.allocations, [
    { name: 'Alex', amountCents: 34 },
    { name: 'Sam', amountCents: 33 },
    { name: 'Jordan', amountCents: 34 },
  ]);
  assert.equal(
    result.allocations.reduce((total, share) => total + share.amountCents, 0),
    101,
  );

  const reordered = splitPercentage(101, ['Jordan', 'Sam', 'Alex'], {
    Jordan: '33.34',
    Sam: '33.33',
    Alex: '33.33',
  });

  assert.deepEqual(
    reordered.allocations,
    [
      { name: 'Jordan', amountCents: 34 },
      { name: 'Sam', amountCents: 33 },
      { name: 'Alex', amountCents: 34 },
    ],
  );
});

test('percentage preview and validation report incomplete totals', () => {
  const preview = calculatePercentagePreviewCents(1000, [
    { name: 'Alex', basisPoints: 3333 },
    { name: 'Sam', basisPoints: 3333 },
    { name: 'Jordan', basisPoints: 3334 },
  ]);
  const invalid = splitPercentage(1000, ROOMMATES, {
    Alex: '33.33',
    Sam: '33.33',
    Jordan: '33.33',
  });

  assert.equal(preview, 1000);
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /99\.99%/);
});

test('normalizeStoredSplit preserves legacy equal expenses and repairs percentages', () => {
  assert.deepEqual(normalizeStoredSplit(undefined, 1000, ROOMMATES), {
    ok: true,
    split: null,
  });
  assert.deepEqual(normalizeStoredSplit({ mode: 'equal' }, 1000, ROOMMATES), {
    ok: true,
    split: null,
  });

  const normalized = normalizeStoredSplit(
    {
      mode: 'percentage',
      percentages: [
        { name: 'Alex', basisPoints: 3333 },
        { name: 'Sam', basisPoints: 3333 },
        { name: 'Jordan', basisPoints: 3334 },
      ],
      allocations: [{ name: 'Wrong', amountCents: 1 }],
    },
    101,
    ROOMMATES,
  );

  assert.equal(normalized.ok, true);
  assert.deepEqual(normalized.split.allocations, [
    { name: 'Alex', amountCents: 34 },
    { name: 'Sam', amountCents: 33 },
    { name: 'Jordan', amountCents: 34 },
  ]);
});

test('storage migration preserves legacy equal expenses and validates stored splits', () => {
  const legacy = normalizeState({
    version: DATA_VERSION,
    roommates: [...ROOMMATES],
    expenses: [
      {
        id: 'legacy',
        description: 'Legacy rent',
        amountCents: 1000,
        payer: 'Alex',
        participants: ['Alex', 'Sam'],
        createdAt: 1,
      },
    ],
  });

  assert.equal(Object.hasOwn(legacy.expenses[0], 'split'), false);
  assert.deepEqual(calculateExpenseShares(legacy.expenses[0]), [
    { name: 'Alex', amountCents: 500 },
    { name: 'Sam', amountCents: 500 },
  ]);

  const withCustomSplit = normalizeState({
    version: DATA_VERSION,
    roommates: [...ROOMMATES],
    expenses: [
      {
        id: 'custom',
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
      },
      {
        id: 'broken',
        description: 'Broken split',
        amountCents: 1000,
        payer: 'Alex',
        participants: ['Alex', 'Sam'],
        createdAt: 2,
        split: {
          mode: 'custom',
          allocations: [{ name: 'Alex', amountCents: 1000 }],
        },
      },
    ],
  });

  assert.equal(withCustomSplit.expenses.length, 1);
  assert.deepEqual(withCustomSplit.expenses[0].split.allocations, [
    { name: 'Alex', amountCents: 160000 },
    { name: 'Sam', amountCents: 150000 },
    { name: 'Jordan', amountCents: 134000 },
  ]);
});

test('addExpense stores custom and percentage splits with integer cents', () => {
  let state = createState();
  const custom = addExpense(
    state,
    {
      description: 'Rent',
      amount: '4440.00',
      payer: 'Alex',
      participants: ROOMMATES,
      splitMode: 'custom',
      customAmounts: {
        Alex: '1600.00',
        Sam: '1500.00',
        Jordan: '1340.00',
      },
    },
    { now: 1 },
  );

  assert.equal(custom.ok, true);
  assert.deepEqual(custom.expense.split, {
    mode: 'custom',
    allocations: [
      { name: 'Alex', amountCents: 160000 },
      { name: 'Sam', amountCents: 150000 },
      { name: 'Jordan', amountCents: 134000 },
    ],
  });
  state = custom.state;

  const percentage = addExpense(
    state,
    {
      description: 'Internet',
      amount: '100.01',
      payer: 'Sam',
      participants: ROOMMATES,
      splitMode: 'percentage',
      percentages: {
        Alex: '33.33',
        Sam: '33.33',
        Jordan: '33.34',
      },
    },
    { now: 2 },
  );

  assert.equal(percentage.ok, true);
  assert.deepEqual(percentage.expense.split.allocations, [
    { name: 'Alex', amountCents: 3333 },
    { name: 'Sam', amountCents: 3333 },
    { name: 'Jordan', amountCents: 3335 },
  ]);
});

test('updateExpenseSplit edits a split without changing the expense identity', () => {
  const added = addExpense(
    createState(),
    {
      description: 'Utilities',
      amount: '300.00',
      payer: 'Alex',
      participants: ROOMMATES,
    },
    { now: 1 },
  );
  const edited = updateExpenseSplit(added.state, added.expense.id, {
    mode: 'custom',
    customAmounts: {
      Alex: '100.00',
      Sam: '100.00',
      Jordan: '100.00',
    },
  });

  assert.equal(edited.ok, true);
  assert.equal(edited.expense.id, added.expense.id);
  assert.equal(edited.expense.description, 'Utilities');
  assert.equal(edited.expense.amountCents, 30000);
  assert.deepEqual(edited.expense.split.allocations, [
    { name: 'Alex', amountCents: 10000 },
    { name: 'Sam', amountCents: 10000 },
    { name: 'Jordan', amountCents: 10000 },
  ]);
});
