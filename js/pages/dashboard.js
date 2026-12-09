import { calculateNetBalances, formatCents } from '../logic.js';
import { loadState } from '../storage.js';
import { formatDate } from '../ui.js';

function balanceLabel(balanceCents) {
  if (balanceCents > 0) {
    return `is owed ${formatCents(balanceCents)}`;
  }

  if (balanceCents < 0) {
    return `owes ${formatCents(Math.abs(balanceCents))}`;
  }

  return 'settled up';
}

function balanceTone(balanceCents) {
  if (balanceCents > 0) return 'positive';
  if (balanceCents < 0) return 'negative';
  return 'neutral';
}

export function initDashboardPage({ root = document, storage } = {}) {
  const elements = {
    metricTotal: root.querySelector('#metric-total'),
    metricOutstanding: root.querySelector('#metric-outstanding'),
    metricRoommates: root.querySelector('#metric-roommates'),
    totalNote: root.querySelector('#metric-total-note'),
    outstandingNote: root.querySelector('#metric-outstanding-note'),
    balanceEmpty: root.querySelector('#balance-empty'),
    balanceList: root.querySelector('#balance-list'),
    recentEmpty: root.querySelector('#recent-empty'),
    recentList: root.querySelector('#recent-list'),
  };

  let state = loadState(storage);

  function getPayments() {
    return Array.isArray(state.payments) ? state.payments : [];
  }

  function renderMetrics(balances) {
    const totalCents = state.expenses.reduce(
      (total, expense) => total + expense.amountCents,
      0,
    );
    const outstandingCents = balances
      .filter((balance) => balance.balanceCents > 0)
      .reduce((total, balance) => total + balance.balanceCents, 0);
    const openBalances = balances.filter(
      (balance) => balance.balanceCents !== 0,
    ).length;

    elements.metricTotal.textContent = formatCents(totalCents);
    elements.metricOutstanding.textContent = formatCents(outstandingCents);
    elements.metricRoommates.textContent = String(state.roommates.length);
    elements.totalNote.textContent = `${state.expenses.length} recorded ${
      state.expenses.length === 1 ? 'expense' : 'expenses'
    }`;
    elements.outstandingNote.textContent = `${openBalances} open ${
      openBalances === 1 ? 'balance' : 'balances'
    }`;
  }

  function renderBalances(balances) {
    const hasBalances = balances.length > 0;

    elements.balanceList.replaceChildren();
    elements.balanceEmpty.hidden = hasBalances;
    elements.balanceList.hidden = !hasBalances;

    for (const balance of balances) {
      const item = root.createElement('li');
      const name = root.createElement('span');
      const value = root.createElement('span');

      item.className = `balance-item balance-${balanceTone(balance.balanceCents)}`;
      name.className = 'balance-name';
      name.textContent = balance.name;
      value.className = 'balance-value';
      value.textContent = balanceLabel(balance.balanceCents);

      item.append(name, value);
      elements.balanceList.append(item);
    }
  }

  function renderRecent() {
    const expenses = state.expenses.map((expense) => ({
      type: 'expense',
      title: expense.description,
      meta: `Expense · Paid by ${expense.payer} · ${formatDate(expense.createdAt)}`,
      amountCents: expense.amountCents,
      createdAt: expense.createdAt,
      href: 'expenses.html',
    }));
    const payments = getPayments().map((payment) => ({
      type: 'payment',
      title: `${payment.from} paid ${payment.to}`,
      meta: `Payment · ${formatDate(payment.createdAt)}`,
      amountCents: payment.amountCents,
      createdAt: payment.createdAt,
      href: 'payments.html',
    }));
    const activity = [...expenses, ...payments]
      .sort(
        (a, b) =>
          b.createdAt - a.createdAt ||
          (a.title < b.title ? -1 : a.title > b.title ? 1 : 0),
      )
      .slice(0, 6);
    const hasActivity = activity.length > 0;

    elements.recentList.replaceChildren();
    elements.recentEmpty.hidden = hasActivity;
    elements.recentList.hidden = !hasActivity;

    for (const entry of activity) {
      const item = root.createElement('li');
      const link = root.createElement('a');
      const main = root.createElement('div');
      const title = root.createElement('p');
      const meta = root.createElement('p');
      const amount = root.createElement('span');

      link.className = 'activity-item';
      link.href = entry.href;
      main.className = 'activity-main';
      title.className = 'activity-title';
      title.textContent = entry.title;
      meta.className = 'activity-meta';
      meta.textContent = entry.meta;
      amount.className = 'activity-amount';
      amount.textContent = formatCents(entry.amountCents);

      main.append(title, meta);
      link.append(main, amount);
      item.append(link);
      elements.recentList.append(item);
    }
  }

  function render() {
    const balances = calculateNetBalances(
      state.roommates,
      state.expenses,
      getPayments(),
    );

    renderMetrics(balances);
    renderBalances(balances);
    renderRecent();
  }

  render();

  const view = root.defaultView;

  if (view) {
    view.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        state = loadState(storage);
        render();
      }
    });
  }
}
