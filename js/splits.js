import { formatCents, parseAmountToCents } from './logic.js';

export const SPLIT_MODES = Object.freeze(['equal', 'custom', 'percentage']);

const PERCENT_SCALE = 10000;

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

function validateParticipants(participants) {
  if (!Array.isArray(participants) || participants.length === 0) {
    return 'Select at least one participant.';
  }

  const seen = new Set();

  for (const name of participants) {
    if (!isNonEmptyName(name)) {
      return 'Participant names must be non-empty.';
    }

    if (seen.has(name)) {
      return `Duplicate participant: ${name}.`;
    }

    seen.add(name);
  }

  return null;
}

function validateAmount(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    return 'The expense amount must be a non-negative safe integer.';
  }

  return null;
}

function floorPercentageShare(amountCents, basisPoints) {
  const whole = Math.floor(amountCents / PERCENT_SCALE);
  const fraction = amountCents % PERCENT_SCALE;

  return (
    whole * basisPoints +
    Math.floor((fraction * basisPoints) / PERCENT_SCALE)
  );
}

function percentageFraction(amountCents, basisPoints) {
  return ((amountCents % PERCENT_SCALE) * basisPoints) % PERCENT_SCALE;
}

function allocatePercentageEntries(amountCents, entries) {
  const allocations = entries.map((entry) => ({
    name: entry.name,
    amountCents: floorPercentageShare(amountCents, entry.basisPoints),
    fraction: percentageFraction(amountCents, entry.basisPoints),
  }));
  const allocated = allocations.reduce(
    (total, entry) => total + entry.amountCents,
    0,
  );
  const remainder = amountCents - allocated;
  const byRemainder = [...allocations].sort(
    (a, b) => b.fraction - a.fraction || compareNames(a.name, b.name),
  );

  for (let index = 0; index < remainder; index += 1) {
    byRemainder[index].amountCents += 1;
  }

  return allocations.map((entry) => ({
    name: entry.name,
    amountCents: entry.amountCents,
  }));
}

/**
 * Parse a percentage entered as text or a number into basis points.
 * One basis point is one hundredth of a percent, so 33.33% === 3333.
 *
 * @param {string | number} raw
 * @returns {{ ok: true, basisPoints: number } | { ok: false, error: string }}
 */
export function parsePercentageToBasisPoints(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return { ok: false, error: 'Enter a percentage.' };
  }

  const text = String(raw).trim();

  if (text === '') {
    return { ok: false, error: 'Enter a percentage.' };
  }

  if (!/^(?:\d{1,3}(?:\.\d{1,2})?|\.\d{1,2})$/.test(text)) {
    return { ok: false, error: 'Enter a percentage like 33.33.' };
  }

  const [wholePart = '0', fractionPart = ''] = text.split('.');
  const basisPoints =
    Number(wholePart || '0') * 100 +
    Number(fractionPart.padEnd(2, '0') || '0');

  if (basisPoints > PERCENT_SCALE) {
    return { ok: false, error: 'A percentage cannot exceed 100.' };
  }

  return { ok: true, basisPoints };
}

/**
 * Format basis points as a percentage without locale-dependent formatting.
 *
 * @param {number} basisPoints
 * @returns {string}
 */
export function formatBasisPoints(basisPoints) {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0) {
    throw new TypeError('basisPoints must be a non-negative safe integer.');
  }

  const whole = Math.floor(basisPoints / 100);
  const fraction = basisPoints % 100;

  if (fraction === 0) {
    return String(whole);
  }

  return `${whole}.${String(fraction).padStart(2, '0')}`;
}

/**
 * Split an amount using exact custom cents for each participant.
 *
 * @param {number} amountCents
 * @param {string[]} participants
 * @param {Record<string, unknown>} rawAmounts
 * @returns {{ ok: true, allocations: Array<{ name: string, amountCents: number }> } | { ok: false, error: string }}
 */
export function splitCustom(amountCents, participants, rawAmounts) {
  const participantError = validateParticipants(participants);
  const amountError = validateAmount(amountCents);

  if (participantError) {
    return { ok: false, error: participantError };
  }

  if (amountError) {
    return { ok: false, error: amountError };
  }

  if (!isRecord(rawAmounts)) {
    return { ok: false, error: 'Enter a custom amount for each participant.' };
  }

  const allocations = [];
  let allocatedCents = 0;

  for (const name of participants) {
    const parsed = parseAmountToCents(rawAmounts[name]);

    if (!parsed.ok) {
      return { ok: false, error: `Enter a valid amount for ${name}.` };
    }

    allocations.push({ name, amountCents: parsed.cents });
    allocatedCents += parsed.cents;
  }

  if (allocatedCents !== amountCents) {
    const difference = amountCents - allocatedCents;
    const verb = difference > 0 ? 'Add' : 'Remove';
    const amount = formatCents(Math.abs(difference));

    return {
      ok: false,
      error: `Allocated ${formatCents(allocatedCents)}. ${verb} ${amount} so custom amounts equal the total.`,
    };
  }

  return { ok: true, allocations };
}

/**
 * Split an amount by percentages. Percentages must total exactly 100%.
 * Leftover cents go to the largest fractional share, then sorted name order.
 *
 * @param {number} amountCents
 * @param {string[]} participants
 * @param {Record<string, unknown>} rawPercentages
 * @returns {{ ok: true, percentages: Array<{ name: string, basisPoints: number }>, allocations: Array<{ name: string, amountCents: number }> } | { ok: false, error: string }}
 */
export function splitPercentage(amountCents, participants, rawPercentages) {
  const participantError = validateParticipants(participants);
  const amountError = validateAmount(amountCents);

  if (participantError) {
    return { ok: false, error: participantError };
  }

  if (amountError) {
    return { ok: false, error: amountError };
  }

  if (!isRecord(rawPercentages)) {
    return { ok: false, error: 'Enter a percentage for each participant.' };
  }

  const percentages = [];
  let totalBasisPoints = 0;

  for (const name of participants) {
    const parsed = parsePercentageToBasisPoints(rawPercentages[name]);

    if (!parsed.ok) {
      return { ok: false, error: `Enter a valid percentage for ${name}.` };
    }

    percentages.push({ name, basisPoints: parsed.basisPoints });
    totalBasisPoints += parsed.basisPoints;
  }

  if (totalBasisPoints !== PERCENT_SCALE) {
    return {
      ok: false,
      error: `Percentages total ${formatBasisPoints(totalBasisPoints)}%; they must add up to 100%.`,
    };
  }

  return {
    ok: true,
    percentages,
    allocations: allocatePercentageEntries(amountCents, percentages),
  };
}

/**
 * Preview the cents covered by valid percentage entries before the total is 100%.
 *
 * @param {number} amountCents
 * @param {Array<{ name: string, basisPoints: number }>} percentages
 * @returns {number}
 */
export function calculatePercentagePreviewCents(amountCents, percentages) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    return 0;
  }

  if (!Array.isArray(percentages)) {
    return 0;
  }

  const valid = percentages.filter(
    (entry) =>
      Number.isSafeInteger(entry?.basisPoints) &&
      entry.basisPoints >= 0 &&
      entry.basisPoints <= PERCENT_SCALE,
  );
  const totalBasisPoints = valid.reduce(
    (total, entry) => total + entry.basisPoints,
    0,
  );

  if (totalBasisPoints === PERCENT_SCALE) {
    return amountCents;
  }

  return valid.reduce(
    (total, entry) => total + floorPercentageShare(amountCents, entry.basisPoints),
    0,
  );
}

/**
 * Create the persisted split object for a new or edited expense.
 * Equal splits intentionally return null so legacy equal expenses keep their
 * existing stored shape.
 *
 * @param {string} mode
 * @param {number} amountCents
 * @param {string[]} participants
 * @param {{ customAmounts?: Record<string, unknown>, percentages?: Record<string, unknown> }} [input]
 * @returns {{ ok: true, split: object | null } | { ok: false, error: string }}
 */
export function createExpenseSplit(mode, amountCents, participants, input = {}) {
  const normalizedMode = mode ?? 'equal';

  if (!SPLIT_MODES.includes(normalizedMode)) {
    return { ok: false, error: 'Choose a valid split method.' };
  }

  if (normalizedMode === 'equal') {
    return { ok: true, split: null };
  }

  if (normalizedMode === 'custom') {
    const result = splitCustom(
      amountCents,
      participants,
      isRecord(input) ? input.customAmounts : null,
    );

    if (!result.ok) {
      return result;
    }

    return {
      ok: true,
      split: { mode: 'custom', allocations: result.allocations },
    };
  }

  const result = splitPercentage(
    amountCents,
    participants,
    isRecord(input) ? input.percentages : null,
  );

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    split: {
      mode: 'percentage',
      percentages: result.percentages,
      allocations: result.allocations,
    },
  };
}

/**
 * Validate and normalize a split loaded from storage.
 *
 * @param {unknown} split
 * @param {number} amountCents
 * @param {string[]} participants
 * @returns {{ ok: true, split: object | null } | { ok: false, error: string }}
 */
export function normalizeStoredSplit(split, amountCents, participants) {
  if (split == null) {
    return { ok: true, split: null };
  }

  if (!isRecord(split)) {
    return { ok: false, error: 'Invalid split data.' };
  }

  if (split.mode === 'equal') {
    return { ok: true, split: null };
  }

  if (split.mode === 'custom') {
    if (!Array.isArray(split.allocations)) {
      return { ok: false, error: 'Invalid custom split.' };
    }

    const byName = new Map();

    for (const entry of split.allocations) {
      if (!isRecord(entry) || !isNonEmptyName(entry.name)) {
        return { ok: false, error: 'Invalid custom split allocation.' };
      }

      if (
        !Number.isSafeInteger(entry.amountCents) ||
        entry.amountCents < 0 ||
        byName.has(entry.name)
      ) {
        return { ok: false, error: 'Invalid custom split allocation.' };
      }

      byName.set(entry.name, entry.amountCents);
    }

    if (byName.size !== participants.length) {
      return { ok: false, error: 'Custom split must cover every participant.' };
    }

    let allocatedCents = 0;

    for (const name of participants) {
      if (!byName.has(name)) {
        return {
          ok: false,
          error: 'Custom split must cover every participant.',
        };
      }

      allocatedCents += byName.get(name);
    }

    if (allocatedCents !== amountCents) {
      return { ok: false, error: 'Custom split must equal the expense total.' };
    }

    return {
      ok: true,
      split: {
        mode: 'custom',
        allocations: participants.map((name) => ({
          name,
          amountCents: byName.get(name),
        })),
      },
    };
  }

  if (split.mode === 'percentage') {
    if (!Array.isArray(split.percentages)) {
      return { ok: false, error: 'Invalid percentage split.' };
    }

    const byName = new Map();

    for (const entry of split.percentages) {
      if (
        !isRecord(entry) ||
        !isNonEmptyName(entry.name) ||
        !Number.isSafeInteger(entry.basisPoints) ||
        entry.basisPoints < 0 ||
        entry.basisPoints > PERCENT_SCALE ||
        byName.has(entry.name)
      ) {
        return { ok: false, error: 'Invalid percentage split.' };
      }

      byName.set(entry.name, entry.basisPoints);
    }

    if (byName.size !== participants.length) {
      return {
        ok: false,
        error: 'Percentage split must cover every participant.',
      };
    }

    const percentages = [];
    let totalBasisPoints = 0;

    for (const name of participants) {
      if (!byName.has(name)) {
        return {
          ok: false,
          error: 'Percentage split must cover every participant.',
        };
      }

      const basisPoints = byName.get(name);
      percentages.push({ name, basisPoints });
      totalBasisPoints += basisPoints;
    }

    if (totalBasisPoints !== PERCENT_SCALE) {
      return { ok: false, error: 'Percentages must total 100%.' };
    }

    return {
      ok: true,
      split: {
        mode: 'percentage',
        percentages,
        allocations: allocatePercentageEntries(amountCents, percentages),
      },
    };
  }

  return { ok: false, error: 'Unknown split method.' };
}
