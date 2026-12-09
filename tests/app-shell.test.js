import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_VERSION, renderVersion } from '../js/app.js';
import { NAV_ITEMS, getActivePage, renderNavigation } from '../js/nav.js';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

const PAGES = [
  {
    file: 'index.html',
    pageId: 'dashboard',
    controller: 'js/pages/dashboard.js',
    ids: [
      'metric-total',
      'metric-total-note',
      'metric-outstanding',
      'metric-outstanding-note',
      'metric-roommates',
      'balance-empty',
      'balance-list',
      'recent-empty',
      'recent-list',
    ],
  },
  {
    file: 'expenses.html',
    pageId: 'expenses',
    controller: 'js/pages/expenses.js',
    ids: [
      'add-expense-button',
      'no-roommates-note',
      'expense-dialog',
      'expense-dialog-title',
      'close-expense-dialog',
      'expense-form',
      'expense-description',
      'expense-amount',
      'expense-payer',
      'expense-participants',
      'expense-split-mode',
      'split-inputs',
      'split-summary',
      'edit-mode-notice',
      'expense-submit',
      'cancel-edit-button',
      'expense-error',
      'history-empty',
      'expense-list',
      'history-error',
    ],
  },
  {
    file: 'roommates.html',
    pageId: 'roommates',
    controller: 'js/pages/roommates.js',
    ids: [
      'roommate-form',
      'roommate-name',
      'roommate-error',
      'roommate-empty',
      'roommate-list',
      'roommate-summary-empty',
      'roommate-summary-list',
      'clear-data-button',
      'reset-confirm',
      'reset-confirm-text',
      'clear-data-confirm',
      'clear-data-cancel',
      'reset-error',
    ],
  },
  {
    file: 'payments.html',
    pageId: 'payments',
    controller: 'js/pages/payments.js',
    ids: [
      'record-payment-button',
      'debts-empty',
      'debt-list',
      'payments-error',
      'settlement-empty',
      'settlement-list',
      'payment-history-empty',
      'payment-history-list',
      'payment-dialog',
      'payment-form',
      'close-payment-dialog',
      'cancel-payment-button',
      'payment-debt',
      'payment-debt-help',
      'payment-amount',
      'payment-error',
    ],
  },
];

async function readProjectFile(file) {
  return readFile(path.join(projectRoot, file), 'utf8');
}

function collectIds(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.className = '';
    this.textContent = '';
    this.href = '';
    this.dataset = {};
    this.classList = {
      values: new Set(),
      add: (...names) => {
        for (const name of names) {
          this.classList.values.add(name);
        }
      },
      contains: (name) => this.classList.values.has(name),
    };
  }

  append(...nodes) {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes) {
    this.children = [...nodes];
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }
}

test('app version matches the v0.1.0 shell', () => {
  assert.equal(APP_VERSION, '0.1.0');
});

test('renderVersion writes the app version into tagged elements', () => {
  const elements = [{ textContent: '' }, { textContent: '' }];
  let selectorUsed = '';
  const root = {
    querySelectorAll(selector) {
      selectorUsed = selector;
      return elements;
    },
  };

  renderVersion(root);

  assert.equal(selectorUsed, '[data-app-version]');
  assert.deepEqual(
    elements.map((element) => element.textContent),
    ['0.1.0', '0.1.0'],
  );
});

test('navigation model connects all four pages with relative paths', () => {
  assert.deepEqual(
    NAV_ITEMS.map((item) => ({ id: item.id, href: item.href })),
    [
      { id: 'dashboard', href: 'index.html' },
      { id: 'expenses', href: 'expenses.html' },
      { id: 'roommates', href: 'roommates.html' },
      { id: 'payments', href: 'payments.html' },
    ],
  );
  assert.equal(getActivePage('payments'), 'payments');
  assert.equal(getActivePage('missing-page'), 'dashboard');
});

test('renderNavigation builds shared sidebar links and marks the active page', () => {
  const nav = new FakeElement('nav');
  const root = {
    body: { dataset: { page: 'payments' } },
    querySelectorAll(selector) {
      return selector === '[data-nav]' ? [nav] : [];
    },
    createElement(tagName) {
      return new FakeElement(tagName);
    },
    createElementNS(_namespace, tagName) {
      return new FakeElement(tagName);
    },
  };

  renderNavigation(root);

  const list = nav.children[0];
  assert.equal(list.tagName, 'ul');
  assert.equal(list.children.length, 4);

  const links = list.children.map((item) => item.children[0]);
  assert.deepEqual(
    links.map((link) => link.href),
    ['index.html', 'expenses.html', 'roommates.html', 'payments.html'],
  );

  for (const link of links) {
    assert.ok(link.children.some((child) => child.tagName === 'svg'));
    assert.ok(link.children.some((child) => child.tagName === 'span'));
  }

  const activeLink = links.find((link) => link.href === 'payments.html');
  assert.ok(activeLink.classList.contains('is-active'));
  assert.equal(activeLink.attributes['aria-current'], 'page');
  assert.equal(
    links.filter((link) => link.attributes['aria-current'] === 'page').length,
    1,
  );
});

for (const page of PAGES) {
  test(`${page.file} uses the shared multi-page shell`, async () => {
    const html = await readProjectFile(page.file);

    assert.match(html, /<html lang="en">/);
    assert.match(html, new RegExp(`<body data-page="${page.pageId}">`));
    assert.match(html, /<main\b[^>]*id="main"/);
    assert.match(html, /class="skip-link"/);
    assert.match(html, /data-nav="sidebar"/);
    assert.match(html, /data-nav="mobile"/);
    assert.match(html, /class="wordmark"[\s\S]*?roomsplit/);
    assert.match(html, /data-app-version/);
    assert.match(html, /id="storage-warning"/);
    assert.match(html, /id="app-status"[^>]*role="status"/);
    assert.match(html, /href="favicon\.svg"/);
    assert.match(html, /href="styles\.css"/);
    assert.match(html, /src="js\/app\.js"/);
    assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:)?\/\//i);
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  });

  test(`${page.file} exposes the required page controls`, async () => {
    const html = await readProjectFile(page.file);
    const ids = collectIds(html);

    for (const id of page.ids) {
      assert.ok(ids.includes(id), `${page.file} is missing #${id}`);
    }

    assert.equal(
      new Set(ids).size,
      ids.length,
      `${page.file} must not reuse an element id`,
    );
  });

  test(`${page.controller} DOM references resolve to ${page.file}`, async () => {
    const [html, source] = await Promise.all([
      readProjectFile(page.file),
      readProjectFile(page.controller),
    ]);
    const htmlIds = new Set(collectIds(html));
    const referencedIds = [
      ...source.matchAll(/querySelector\(\s*['"]#([\w-]+)['"]\s*\)/g),
    ].map((match) => match[1]);

    assert.ok(
      referencedIds.length > 0,
      `${page.controller} has no element references`,
    );

    for (const id of referencedIds) {
      assert.ok(
        htmlIds.has(id),
        `${page.controller} references missing element #${id}`,
      );
    }
  });
}

test('dashboard includes household metrics, balances, recent activity, and quick links', async () => {
  const html = await readProjectFile('index.html');

  assert.match(html, /Total household expenses/);
  assert.match(html, /Outstanding balances/);
  assert.match(html, /Recent transactions/);
  assert.match(html, /class="quick-card"[^>]*href="expenses\.html"/);
  assert.match(html, /class="quick-card"[^>]*href="roommates\.html"/);
  assert.match(html, /class="quick-card"[^>]*href="payments\.html"/);
});

test('expenses page includes split editing controls inside a dialog', async () => {
  const html = await readProjectFile('expenses.html');

  assert.match(html, /<dialog[^>]*id="expense-dialog"/);
  assert.match(html, /id="expense-dialog"[^>]*aria-labelledby="expense-dialog-title"/);
  assert.match(html, /<label[^>]*for="expense-description"/);
  assert.match(html, /<label[^>]*for="expense-amount"/);
  assert.match(html, /<label[^>]*for="expense-payer"/);
  assert.match(html, /<legend>Split between<\/legend>/);
  assert.match(html, /<button[^>]*type="submit"/);
  assert.match(html, /id="expense-error"[^>]*role="alert"/);
  assert.match(html, /id="history-error"[^>]*role="alert"/);

  for (const value of ['equal', 'custom', 'percentage']) {
    assert.match(html, new RegExp(`<option value="${value}"`));
  }
});

test('roommates page includes member management, obligations, and confirmed reset', async () => {
  const html = await readProjectFile('roommates.html');

  assert.match(html, /<label[^>]*for="roommate-name"/);
  assert.match(html, /id="roommate-error"[^>]*role="alert"/);
  assert.match(html, /Balances and open debts/);
  assert.match(html, /Clear all data/);
  assert.match(html, /id="reset-error"[^>]*role="alert"/);
  assert.match(html, /id="clear-data-button"[^>]*aria-expanded="false"/);
  assert.match(html, /id="clear-data-button"[^>]*aria-controls="reset-confirm"/);
  assert.match(
    html,
    /<button(?=[^>]*\bid="clear-data-confirm")(?=[^>]*\btype="button")[^>]*>/,
  );
  assert.match(
    html,
    /<button(?=[^>]*\bid="clear-data-cancel")(?=[^>]*\btype="button")[^>]*>/,
  );
});

test('payments page includes debts, partial/full controls, history, and settlement', async () => {
  const html = await readProjectFile('payments.html');

  assert.match(html, /Outstanding expense debts/);
  assert.match(html, /Payment history/);
  assert.match(html, /settlement suggestions stay separate/);
  assert.match(html, /aria-label="Simplified settlement suggestions"/);
  assert.match(html, /id="payments-error"[^>]*role="alert"/);
  assert.match(html, /<dialog[^>]*id="payment-dialog"/);
  assert.match(html, /id="payment-dialog"[^>]*aria-labelledby="payment-dialog-title"/);
  assert.match(html, /<label[^>]*for="payment-debt"/);
  assert.match(html, /<label[^>]*for="payment-amount"/);
  assert.match(html, /id="payment-error"[^>]*role="alert"/);
  assert.match(html, /id="record-payment-button"[^>]*disabled/);
});

test('app module initializes all page controllers only in a browser', async () => {
  const source = await readProjectFile('js/app.js');

  assert.match(source, /typeof document !== 'undefined'/);
  assert.match(source, /export function initApp/);
  assert.match(source, /initDashboardPage/);
  assert.match(source, /initExpensesPage/);
  assert.match(source, /initRoommatesPage/);
  assert.match(source, /initPaymentsPage/);
  assert.match(source, /initApp\(\)/);
});

test('styles.css uses the editorial palette and responsive navigation', async () => {
  const css = await readProjectFile('styles.css');

  for (const value of ['#f7f7f2', '#183c32', '#dce8df', '#202522']) {
    assert.match(css, new RegExp(value, 'i'));
  }

  assert.match(css, /@media\s*\(/);
  assert.match(css, /\.bottom-nav/);
  assert.match(css, /\.sidebar-nav/);
  assert.match(css, /\.nav-link\.is-active/);
  assert.match(css, /\[hidden\]\s*\{[^}]*display:\s*none/);
  assert.match(css, /\.balance-positive/);
  assert.match(css, /\.balance-negative/);
  assert.match(css, /\.confirm-reset/);
  assert.match(css, /\.dialog::backdrop/);
  assert.doesNotMatch(css, /@import/i);
  assert.doesNotMatch(css, /url\(\s*["']?(?:https?:)?\/\//i);
});

test('package.json declares no runtime or development dependencies', async () => {
  const packageJson = JSON.parse(await readProjectFile('package.json'));

  assert.equal(packageJson.type, 'module');
  assert.deepEqual(packageJson.dependencies ?? {}, {});
  assert.deepEqual(packageJson.devDependencies ?? {}, {});
});

test('GitHub Actions workflow runs node --test', async () => {
  const workflow = await readProjectFile('.github/workflows/test.yml');

  assert.match(workflow, /name:\s*Test/);
  assert.match(workflow, /on:\s*\n\s*push:/);
  assert.match(workflow, /pull_request:/);
  assert.match(workflow, /actions\/checkout@v4/);
  assert.match(workflow, /actions\/setup-node@v4/);
  assert.match(workflow, /node-version:\s*20/);
  assert.match(workflow, /run:\s*node --test/);
});
