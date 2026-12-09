import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseAmountToCents,
  formatCents,
  splitEqual,
  calculateNetBalances,
  calculateSettlement,
} from '../js/logic.js';

const logicPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../js/logic.js',
);

test('logic module stays DOM-free', async () => {
  const source = await readFile(logicPath, 'utf8');

  assert.doesNotMatch(
    source,
    /\b(?:document|window|localStorage|sessionStorage)\b/,
  );
});

test('parseAmountToCents converts common amount formats to integer cents', () => {
  const cases = [
    ['12.34', 1234],
    ['$12.34', 1234],
    ['  $12.34  ', 1234],
    ['12', 1200],
    ['0.5', 50],
    ['.50', 50],
    ['0.05', 5],
    ['1,234.56', 123456],
    ['0', 0],
    ['0.00', 0],
    [12.3, 1230],
  ];

  for (const [input, expected] of cases) {
    assert.deepEqual(
      parseAmountToCents(input),
      { ok: true, cents: expected },
      `unexpected result for ${JSON.stringify(input)}`,
    );
  }
});

test('parseAmountToCents rejects empty, malformed, and negative amounts', () => {
  const invalidInputs = [
    '',
    '   ',
    'abc',
    '12.345',
    '-1',
    '1.2.3',
    '$',
    '12,34.00',
    '1,23',
    null,
    undefined,
  ];

  for (const input of invalidInputs) {
    const result = parseAmountToCents(input);

    assert.equal(
      result.ok,
      false,
      `expected ${JSON.stringify(input)} to be rejected`,
    );
    assert.equal(typeof result.error, 'string');
    assert.notEqual(result.error, '');
  }
});

test('formatCents renders integer cents as $0.00', () => {
  assert.equal(formatCents(0), '$0.00');
  assert.equal(formatCents(5), '$0.05');
  assert.equal(formatCents(99), '$0.99');
  assert.equal(formatCents(100), '$1.00');
  assert.equal(formatCents(12345), '$123.45');
  assert.equal(formatCents(-12345), '-$123.45');
});

test('formatCents rejects values that are not integer cents', () => {
  assert.throws(() => formatCents(1.5), TypeError);
  assert.throws(() => formatCents('100'), TypeError);
  assert.throws(() => formatCents(Number.NaN), TypeError);
});

test('splitEqual divides an amount evenly when it is divisible', () => {
  assert.deepEqual(splitEqual(1000, ['Sam', 'Alex']), [
    { name: 'Alex', amountCents: 500 },
    { name: 'Sam', amountCents: 500 },
  ]);
});

test('splitEqual assigns leftover cents by sorted participant name', () => {
  const expected = [
    { name: 'Alex', amountCents: 334 },
    { name: 'Jordan', amountCents: 333 },
    { name: 'Sam', amountCents: 333 },
  ];

  assert.deepEqual(splitEqual(1000, ['Sam', 'Alex', 'Jordan']), expected);
  assert.deepEqual(splitEqual(1000, ['Jordan', 'Sam', 'Alex']), expected);
});

test('splitEqual allocates every cent of a tiny amount', () => {
  assert.deepEqual(splitEqual(1, ['C', 'A', 'B']), [
    { name: 'A', amountCents: 1 },
    { name: 'B', amountCents: 0 },
    { name: 'C', amountCents: 0 },
  ]);
});

test('splitEqual handles a zero amount', () => {
  assert.deepEqual(splitEqual(0, ['Sam', 'Alex']), [
    { name: 'Alex', amountCents: 0 },
    { name: 'Sam', amountCents: 0 },
  ]);
});

test('splitEqual rejects invalid amounts and participant lists', () => {
  assert.throws(() => splitEqual(-1, ['Alex']), RangeError);
  assert.throws(() => splitEqual(1.5, ['Alex']), RangeError);
  assert.throws(() => splitEqual(100, []), TypeError);
  assert.throws(() => splitEqual(100, ['Alex', 'Alex']), TypeError);
  assert.throws(() => splitEqual(100, ['']), TypeError);
  assert.throws(() => splitEqual(100, ['Alex', 42]), TypeError);
});

test('calculateNetBalances nets paid amounts against equal shares', () => {
  const roommates = ['Alex', 'Sam', 'Jordan'];
  const expenses = [
    {
      amountCents: 1200,
      payer: 'Alex',
      participants: ['Alex', 'Sam', 'Jordan'],
    },
    {
      amountCents: 900,
      payer: 'Sam',
      participants: ['Alex', 'Sam'],
    },
  ];

  assert.deepEqual(calculateNetBalances(roommates, expenses), [
    { name: 'Alex', balanceCents: 350 },
    { name: 'Jordan', balanceCents: -400 },
    { name: 'Sam', balanceCents: 50 },
  ]);
});

test('calculateNetBalances returns zero balances when there are no expenses', () => {
  assert.deepEqual(calculateNetBalances(['Alex', 'Sam'], []), [
    { name: 'Alex', balanceCents: 0 },
    { name: 'Sam', balanceCents: 0 },
  ]);
});

test('calculateNetBalances supports a payer who is not a participant', () => {
  assert.deepEqual(
    calculateNetBalances(
      ['Alex', 'Sam'],
      [{ amountCents: 500, payer: 'Alex', participants: ['Sam'] }],
    ),
    [
      { name: 'Alex', balanceCents: 500 },
      { name: 'Sam', balanceCents: -500 },
    ],
  );
});

test('calculateNetBalances uses the deterministic remainder allocation', () => {
  assert.deepEqual(
    calculateNetBalances(
      ['Alex', 'Sam', 'Jordan'],
      [
        {
          amountCents: 1000,
          payer: 'Alex',
          participants: ['Sam', 'Alex', 'Jordan'],
        },
      ],
    ),
    [
      { name: 'Alex', balanceCents: 666 },
      { name: 'Jordan', balanceCents: -333 },
      { name: 'Sam', balanceCents: -333 },
    ],
  );
});

test('calculateNetBalances rejects expenses that reference unknown people', () => {
  assert.throws(
    () =>
      calculateNetBalances(
        ['Alex'],
        [{ amountCents: 100, payer: 'Sam', participants: ['Alex'] }],
      ),
    /unknown payer/,
  );

  assert.throws(
    () =>
      calculateNetBalances(
        ['Alex'],
        [{ amountCents: 100, payer: 'Alex', participants: ['Sam'] }],
      ),
    /unknown participant/,
  );
});

test('calculateSettlement simplifies balances into concrete payments', () => {
  const balances = [
    { name: 'Alex', balanceCents: 350 },
    { name: 'Jordan', balanceCents: -400 },
    { name: 'Sam', balanceCents: 50 },
  ];

  assert.deepEqual(calculateSettlement(balances), [
    { from: 'Jordan', to: 'Alex', amountCents: 350 },
    { from: 'Jordan', to: 'Sam', amountCents: 50 },
  ]);
});

test('calculateSettlement is deterministic and reduces payment count', () => {
  const balances = [
    { name: 'Dana', balanceCents: 300 },
    { name: 'Alex', balanceCents: -500 },
    { name: 'Casey', balanceCents: 700 },
    { name: 'Blair', balanceCents: -500 },
  ];

  const payments = calculateSettlement(balances);

  assert.deepEqual(payments, [
    { from: 'Alex', to: 'Casey', amountCents: 500 },
    { from: 'Blair', to: 'Casey', amountCents: 200 },
    { from: 'Blair', to: 'Dana', amountCents: 300 },
  ]);
  assert.equal(payments.length, 3);
});

test('calculateSettlement ignores settled balances and handles no debts', () => {
  assert.deepEqual(
    calculateSettlement([
      { name: 'Alex', balanceCents: 0 },
      { name: 'Sam', balanceCents: 0 },
    ]),
    [],
  );
  assert.deepEqual(calculateSettlement([]), []);
});

test('calculateSettlement does not mutate the supplied balances', () => {
  const balances = [
    { name: 'Alex', balanceCents: 500 },
    { name: 'Sam', balanceCents: -500 },
  ];

  calculateSettlement(balances);

  assert.deepEqual(balances, [
    { name: 'Alex', balanceCents: 500 },
    { name: 'Sam', balanceCents: -500 },
  ]);
});

test('calculateSettlement payment totals match the outstanding debt', () => {
  const balances = [
    { name: 'Alex', balanceCents: 1234 },
    { name: 'Jordan', balanceCents: -234 },
    { name: 'Sam', balanceCents: -1000 },
  ];
  const payments = calculateSettlement(balances);
  const totalPaid = payments.reduce(
    (total, payment) => total + payment.amountCents,
    0,
  );
  const totalDebt = balances
    .filter((entry) => entry.balanceCents < 0)
    .reduce((total, entry) => total + Math.abs(entry.balanceCents), 0);

  assert.equal(totalPaid, totalDebt);
});

test('calculateSettlement rejects malformed balances', () => {
  assert.throws(
    () => calculateSettlement([{ name: '', balanceCents: 0 }]),
    TypeError,
  );
  assert.throws(
    () => calculateSettlement([{ name: 'Alex', balanceCents: 1.5 }]),
    TypeError,
  );
  assert.throws(
    () => calculateSettlement([{ name: 'Alex', balanceCents: 100 }]),
    /sum to zero/,
  );
  assert.throws(
    () =>
      calculateSettlement([
        { name: 'Alex', balanceCents: 100 },
        { name: 'Alex', balanceCents: -100 },
      ]),
    /duplicate balance name/,
  );
});
