import { renderNavigation } from './nav.js';
import { initDashboardPage } from './pages/dashboard.js';
import { initExpensesPage } from './pages/expenses.js';
import { initPaymentsPage } from './pages/payments.js';
import { initRoommatesPage } from './pages/roommates.js';

export const APP_VERSION = '0.1.0';

export function renderVersion(root = document) {
  const versionElements = root.querySelectorAll('[data-app-version]');

  for (const element of versionElements) {
    element.textContent = APP_VERSION;
  }
}

const PAGE_INITIALIZERS = Object.freeze({
  dashboard: initDashboardPage,
  expenses: initExpensesPage,
  roommates: initRoommatesPage,
  payments: initPaymentsPage,
});

export function initApp({ root = document, storage, now = Date.now } = {}) {
  renderVersion(root);
  renderNavigation(root);

  const pageId = root.body?.dataset.page ?? 'dashboard';
  const initialize = PAGE_INITIALIZERS[pageId] ?? PAGE_INITIALIZERS.dashboard;

  initialize({ root, storage, now });
}

if (typeof document !== 'undefined') {
  initApp();
}
