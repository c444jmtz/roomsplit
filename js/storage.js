import { normalizeStoredSplit } from './splits.js';
import { normalizePayments } from './payments.js';

export const STORAGE_KEY = 'roomsplit:v1';
export const DATA_VERSION = 1;

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function normalizeRoommates(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const names = [];
  const seen = new Set();

  for (const entry of value) {
    if (typeof entry !== 'string') {
      continue;
    }

    const name = entry.trim();

    if (name === '' || seen.has(name)) {
      continue;
    }

    seen.add(name);
    names.push(name);
  }

  return names;
}

function normalizeTimestamp(value) {
  if (Number.isSafeInteger(value) && value >= 0) {
    return value;
  }

  return 0;
}

function normalizeExpense(value, knownRoommates) {
  if (!isRecord(value)) {
    return null;
  }

  const description =
    typeof value.description === 'string' ? value.description.trim() : '';

  if (description === '') {
    return null;
  }

  if (!Number.isSafeInteger(value.amountCents) || value.amountCents < 0) {
    return null;
  }

  const payer = typeof value.payer === 'string' ? value.payer.trim() : '';

  if (!knownRoommates.has(payer)) {
    return null;
  }

  if (!Array.isArray(value.participants)) {
    return null;
  }

  const participants = [];
  const seenParticipants = new Set();

  for (const entry of value.participants) {
    if (typeof entry !== 'string') {
      return null;
    }

    const name = entry.trim();

    if (!knownRoommates.has(name)) {
      return null;
    }

    if (seenParticipants.has(name)) {
      continue;
    }

    seenParticipants.add(name);
    participants.push(name);
  }

  if (participants.length === 0) {
    return null;
  }

  const splitResult = normalizeStoredSplit(
    value.split,
    value.amountCents,
    participants,
  );

  if (!splitResult.ok) {
    return null;
  }

  return {
    id: typeof value.id === 'string' ? value.id.trim() : '',
    description,
    amountCents: value.amountCents,
    payer,
    participants,
    createdAt: normalizeTimestamp(value.createdAt),
    split: splitResult.split,
  };
}

function uniqueExpenseId(rawId, index, usedIds) {
  if (rawId !== '' && !usedIds.has(rawId)) {
    return rawId;
  }

  const baseId = `expense-${index + 1}`;
  let candidate = baseId;
  let suffix = 2;

  while (usedIds.has(candidate)) {
    candidate = `${baseId}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function normalizeExpenses(value, knownRoommates) {
  if (!Array.isArray(value)) {
    return [];
  }

  const expenses = [];
  const usedIds = new Set();

  value.forEach((entry, index) => {
    const expense = normalizeExpense(entry, knownRoommates);

    if (!expense) {
      return;
    }

    const id = uniqueExpenseId(expense.id, index, usedIds);

    usedIds.add(id);
    expenses.push({
      id,
      description: expense.description,
      amountCents: expense.amountCents,
      payer: expense.payer,
      participants: expense.participants,
      createdAt: expense.createdAt,
      ...(expense.split ? { split: expense.split } : {}),
    });
  });

  return expenses;
}

/**
 * Create the default persistent app state.
 *
 * @returns {{ version: number, roommates: string[], expenses: object[] }}
 */
export function createEmptyState() {
  return {
    version: DATA_VERSION,
    roommates: [],
    expenses: [],
  };
}

/**
 * Normalize arbitrary stored data into the current versioned shape.
 * Invalid or unsupported data falls back to an empty state. Expenses that
 * reference unknown roommates or contain invalid values are dropped.
 *
 * @param {unknown} value
 * @returns {{ version: number, roommates: string[], expenses: object[] }}
 */
export function normalizeState(value) {
  if (!isRecord(value) || value.version !== DATA_VERSION) {
    return createEmptyState();
  }

  const roommates = normalizeRoommates(value.roommates);
  const expenses = normalizeExpenses(value.expenses, new Set(roommates));
  const normalized = {
    version: DATA_VERSION,
    roommates,
    expenses,
  };

  if (Object.prototype.hasOwnProperty.call(value, 'payments')) {
    normalized.payments = normalizePayments(value.payments, {
      roommates,
      expenses,
    });
  }

  return normalized;
}

/**
 * Serialize app state as normalized JSON for persistence.
 *
 * @param {unknown} state
 * @returns {string}
 */
export function serializeState(state) {
  return JSON.stringify(normalizeState(state));
}

/**
 * Parse persisted JSON safely, falling back to an empty state.
 *
 * @param {unknown} raw
 * @returns {{ version: number, roommates: string[], expenses: object[] }}
 */
export function parseState(raw) {
  if (typeof raw !== 'string') {
    return createEmptyState();
  }

  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return createEmptyState();
  }
}

/**
 * Load app state from storage without throwing on unavailable or corrupt data.
 *
 * @param {Storage | null} [storage]
 * @returns {{ version: number, roommates: string[], expenses: object[] }}
 */
export function loadState(storage = getDefaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') {
    return createEmptyState();
  }

  try {
    return parseState(storage.getItem(STORAGE_KEY));
  } catch {
    return createEmptyState();
  }
}

/**
 * Persist normalized app state. Returns false when storage is unavailable or
 * the write fails.
 *
 * @param {unknown} state
 * @param {Storage | null} [storage]
 * @returns {boolean}
 */
export function saveState(state, storage = getDefaultStorage()) {
  if (!storage || typeof storage.setItem !== 'function') {
    return false;
  }

  try {
    storage.setItem(STORAGE_KEY, serializeState(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove the persisted RoomSplit state. Returns false when storage is
 * unavailable or the removal fails.
 *
 * @param {Storage | null} [storage]
 * @returns {boolean}
 */
export function clearState(storage = getDefaultStorage()) {
  if (!storage || typeof storage.removeItem !== 'function') {
    return false;
  }

  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
