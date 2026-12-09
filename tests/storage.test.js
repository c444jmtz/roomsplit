import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY,
  DATA_VERSION,
  createEmptyState,
  normalizeState,
  serializeState,
  parseState,
  loadState,
  saveState,
  clearState,
} from '../js/storage.js';
import {
  calculateNetBalances,
  calculateSettlement,
} from '../js/logic.js';

const SAMPLE_STATE = {
  version: DATA_VERSION,
  roommates: ['Alex', 'Sam'],
  expenses: [
    {
      id: 'exp-1',
      description: 'Rent',
      amountCents: 100000,
      payer: 'Alex',
      participants: ['Alex', 'Sam'],
      createdAt: 1700000000000,
    },
  ],
};

function createMemoryStorage(initialEntries = {}) {
  const items = new Map(Object.entries(initialEntries));

  return {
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
}

test('storage key and data version are namespaced and explicit', () => {
  assert.equal(STORAGE_KEY, 'roomsplit:v1');
  assert.equal(DATA_VERSION, 1);
});

test('createEmptyState returns the current versioned empty state', () => {
  assert.deepEqual(createEmptyState(), {
    version: DATA_VERSION,
    roommates: [],
    expenses: [],
  });
});

test('normalizeState falls back to an empty state for unsupported data', () => {
  const invalidValues = [
    null,
    undefined,
    [],
    'roomsplit',
    42,
    { version: 2, roommates: ['Alex'], expenses: [] },
    { roommates: ['Alex'], expenses: [] },
    { version: '1', roommates: ['Alex'], expenses: [] },
  ];

  for (const value of invalidValues) {
    assert.deepEqual(
      normalizeState(value),
      createEmptyState(),
      `expected ${JSON.stringify(value)} to normalize to an empty state`,
    );
  }
});

test('normalizeState trims and deduplicates roommate names', () => {
  const normalized = normalizeState({
    version: DATA_VERSION,
    roommates: [' Alex ', 'Sam', 'Sam', '', '   ', 42, 'Jordan', 'Alex'],
    expenses: [],
  });

  assert.deepEqual(normalized.roommates, ['Alex', 'Sam', 'Jordan']);
  assert.deepEqual(
    normalizeState({ version: DATA_VERSION, roommates: 'Alex' }).roommates,
    [],
  );
});

test('normalizeState trims valid expenses and repairs missing timestamps', () => {
  const normalized = normalizeState({
    version: DATA_VERSION,
    roommates: [' Alex ', 'Sam'],
    expenses: [
      {
        id: ' exp-1 ',
        description: '  Groceries ',
        amountCents: 1200,
        payer: ' Alex ',
        participants: [' Sam ', ' Alex ', 'Sam'],
        createdAt: 12345,
      },
      {
        id: 'exp-2',
        description: 'Utilities',
        amountCents: 600,
        payer: 'Sam',
        participants: ['Sam'],
        createdAt: 'not-a-date',
      },
    ],
  });

  assert.deepEqual(normalized.expenses, [
    {
      id: 'exp-1',
      description: 'Groceries',
      amountCents: 1200,
      payer: 'Alex',
      participants: ['Sam', 'Alex'],
      createdAt: 12345,
    },
    {
      id: 'exp-2',
      description: 'Utilities',
      amountCents: 600,
      payer: 'Sam',
      participants: ['Sam'],
      createdAt: 0,
    },
  ]);
});

test('normalizeState drops expenses with invalid or unknown references', () => {
  const invalidExpenses = [
    null,
    [],
    {},
    {
      id: 'e1',
      description: '',
      amountCents: 100,
      payer: 'Alex',
      participants: ['Alex'],
      createdAt: 1,
    },
    {
      id: 'e2',
      description: 'Bad amount',
      amountCents: 1.5,
      payer: 'Alex',
      participants: ['Alex'],
      createdAt: 1,
    },
    {
      id: 'e3',
      description: 'Negative amount',
      amountCents: -1,
      payer: 'Alex',
      participants: ['Alex'],
      createdAt: 1,
    },
    {
      id: 'e4',
      description: 'Unknown payer',
      amountCents: 100,
      payer: 'Ghost',
      participants: ['Alex'],
      createdAt: 1,
    },
    {
      id: 'e5',
      description: 'Unknown participant',
      amountCents: 100,
      payer: 'Alex',
      participants: ['Alex', 'Ghost'],
      createdAt: 1,
    },
    {
      id: 'e6',
      description: 'Empty participants',
      amountCents: 100,
      payer: 'Alex',
      participants: [],
      createdAt: 1,
    },
    {
      id: 'e7',
      description: 'Bad participant type',
      amountCents: 100,
      payer: 'Alex',
      participants: [42],
      createdAt: 1,
    },
  ];

  const normalized = normalizeState({
    version: DATA_VERSION,
    roommates: ['Alex'],
    expenses: invalidExpenses,
  });

  assert.deepEqual(normalized.expenses, []);
});

test('normalizeState repairs missing and duplicate expense ids deterministically', () => {
  const normalized = normalizeState({
    version: DATA_VERSION,
    roommates: ['Alex'],
    expenses: [
      {
        id: '',
        description: 'A',
        amountCents: 100,
        payer: 'Alex',
        participants: ['Alex'],
        createdAt: 1,
      },
      {
        id: 'dup',
        description: 'B',
        amountCents: 100,
        payer: 'Alex',
        participants: ['Alex'],
        createdAt: 2,
      },
      {
        id: 'dup',
        description: 'C',
        amountCents: 100,
        payer: 'Alex',
        participants: ['Alex'],
        createdAt: 3,
      },
      {
        description: 'D',
        amountCents: 100,
        payer: 'Alex',
        participants: ['Alex'],
        createdAt: 4,
      },
    ],
  });

  assert.deepEqual(
    normalized.expenses.map((expense) => expense.id),
    ['expense-1', 'dup', 'expense-3', 'expense-4'],
  );

  const collidingFallback = normalizeState({
    version: DATA_VERSION,
    roommates: ['Alex'],
    expenses: [
      {
        id: 'expense-2',
        description: 'Known',
        amountCents: 100,
        payer: 'Alex',
        participants: ['Alex'],
        createdAt: 1,
      },
      {
        id: '',
        description: 'Recovered',
        amountCents: 100,
        payer: 'Alex',
        participants: ['Alex'],
        createdAt: 2,
      },
    ],
  });

  assert.deepEqual(
    collidingFallback.expenses.map((expense) => expense.id),
    ['expense-2', 'expense-2-2'],
  );
});

test('normalizeState does not mutate the supplied data', () => {
  const input = JSON.parse(JSON.stringify(SAMPLE_STATE));

  normalizeState(input);

  assert.deepEqual(input, SAMPLE_STATE);
});

test('normalized state is safe to pass to balance and settlement calculations', () => {
  const normalized = normalizeState({
    version: DATA_VERSION,
    roommates: [' Alex ', 'Sam', 'Sam'],
    expenses: [
      {
        id: 'rent',
        description: 'Rent',
        amountCents: 1001,
        payer: ' Alex ',
        participants: [' Sam ', 'Alex'],
        createdAt: 1,
      },
      {
        id: 'invalid',
        description: 'Unknown payer',
        amountCents: 100,
        payer: 'Ghost',
        participants: ['Alex'],
        createdAt: 2,
      },
    ],
  });

  assert.deepEqual(normalized.roommates, ['Alex', 'Sam']);
  assert.equal(normalized.expenses.length, 1);

  const balances = calculateNetBalances(
    normalized.roommates,
    normalized.expenses,
  );

  assert.deepEqual(balances, [
    { name: 'Alex', balanceCents: 500 },
    { name: 'Sam', balanceCents: -500 },
  ]);
  assert.deepEqual(calculateSettlement(balances), [
    { from: 'Sam', to: 'Alex', amountCents: 500 },
  ]);
});

test('serializeState writes normalized JSON that parseState can restore', () => {
  const serialized = serializeState(SAMPLE_STATE);

  assert.equal(typeof serialized, 'string');
  assert.deepEqual(JSON.parse(serialized), SAMPLE_STATE);
  assert.deepEqual(parseState(serialized), SAMPLE_STATE);

  const dirtyState = {
    version: DATA_VERSION,
    roommates: [' Alex '],
    expenses: [],
  };

  assert.deepEqual(JSON.parse(serializeState(dirtyState)), {
    version: DATA_VERSION,
    roommates: ['Alex'],
    expenses: [],
  });
});

test('parseState returns an empty state for corrupt or unsupported JSON', () => {
  const invalidTexts = ['', '{', 'null', '[]', '"text"', '{"version":2}'];

  for (const raw of invalidTexts) {
    assert.deepEqual(
      parseState(raw),
      createEmptyState(),
      `expected ${JSON.stringify(raw)} to parse as empty state`,
    );
  }

  assert.deepEqual(parseState(42), createEmptyState());
});

test('saveState persists normalized state under the namespaced key', () => {
  const storage = createMemoryStorage();
  const dirtyState = {
    version: DATA_VERSION,
    roommates: [' Alex ', 'Sam'],
    expenses: [
      {
        id: ' exp-1 ',
        description: '  Rent ',
        amountCents: 100000,
        payer: ' Alex ',
        participants: ['Alex', 'Sam'],
        createdAt: 1700000000000,
      },
    ],
  };

  assert.equal(saveState(dirtyState, storage), true);

  const raw = storage.getItem(STORAGE_KEY);

  assert.equal(typeof raw, 'string');
  assert.deepEqual(JSON.parse(raw), normalizeState(dirtyState));
  assert.deepEqual(loadState(storage), normalizeState(dirtyState));
});

test('loadState reads saved state and falls back for corrupt storage', () => {
  const storage = createMemoryStorage();

  assert.deepEqual(loadState(storage), createEmptyState());

  storage.setItem(STORAGE_KEY, '{not json');
  assert.deepEqual(loadState(storage), createEmptyState());

  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 2, roommates: ['Alex'], expenses: [] }),
  );
  assert.deepEqual(loadState(storage), createEmptyState());
});

test('clearState removes only the RoomSplit key', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: '{}',
    'roomsplit:other': 'keep',
  });

  assert.equal(clearState(storage), true);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(storage.getItem('roomsplit:other'), 'keep');
});

test('storage helpers fail safely when storage is unavailable or throws', () => {
  for (const storage of [null, {}, { getItem: 'not-a-function' }]) {
    assert.deepEqual(loadState(storage), createEmptyState());
    assert.equal(saveState(SAMPLE_STATE, storage), false);
    assert.equal(clearState(storage), false);
  }

  const throwingStorage = {
    getItem() {
      throw new Error('storage blocked');
    },
    setItem() {
      throw new Error('quota exceeded');
    },
    removeItem() {
      throw new Error('storage blocked');
    },
  };

  assert.deepEqual(loadState(throwingStorage), createEmptyState());
  assert.equal(saveState(SAMPLE_STATE, throwingStorage), false);
  assert.equal(clearState(throwingStorage), false);
});
