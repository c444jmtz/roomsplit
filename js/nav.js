export const NAV_ITEMS = Object.freeze([
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: 'index.html',
    icon: 'dashboard',
  },
  {
    id: 'expenses',
    label: 'Expenses',
    href: 'expenses.html',
    icon: 'expenses',
  },
  {
    id: 'roommates',
    label: 'Roommates',
    href: 'roommates.html',
    icon: 'roommates',
  },
  {
    id: 'payments',
    label: 'Payments',
    href: 'payments.html',
    icon: 'payments',
  },
]);

const ICON_PATHS = Object.freeze({
  dashboard:
    'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  expenses:
    'M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v15l-3-2-3 2-3-2-3 2V5A1.5 1.5 0 0 1 6 3.5ZM8.5 8h7M8.5 12h7M8.5 16h4',
  roommates:
    'M15.5 20v-1.5a3.5 3.5 0 0 0-3.5-3.5H6a3.5 3.5 0 0 0-3.5 3.5V20M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21.5 20v-1.5a3.5 3.5 0 0 0-2.6-3.38M15.5 4.62a3.5 3.5 0 0 1 0 6.76',
  payments:
    'M4 7.5h16M4 12h9M4 16.5h6M17 13l3 3-3 3M20 16h-6',
});

export function getActivePage(pageId) {
  return NAV_ITEMS.some((item) => item.id === pageId) ? pageId : 'dashboard';
}

function createIcon(root, name) {
  const svg = root.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = root.createElementNS('http://www.w3.org/2000/svg', 'path');

  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'nav-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  path.setAttribute('d', ICON_PATHS[name] ?? ICON_PATHS.dashboard);
  svg.append(path);

  return svg;
}

export function renderNavigation(root = document) {
  const activePage = getActivePage(root.body?.dataset.page);
  const activeItem =
    NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  for (const label of root.querySelectorAll('[data-page-name]')) {
    label.textContent = activeItem.label;
  }

  for (const nav of root.querySelectorAll('[data-nav]')) {
    const list = root.createElement('ul');
    list.className = 'nav-list';

    for (const item of NAV_ITEMS) {
      const listItem = root.createElement('li');
      const link = root.createElement('a');
      const label = root.createElement('span');

      link.className = 'nav-link';
      link.href = item.href;

      if (item.id === activePage) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }

      label.className = 'nav-label';
      label.textContent = item.label;

      link.append(createIcon(root, item.icon), label);
      listItem.append(link);
      list.append(listItem);
    }

    nav.replaceChildren(list);
  }
}
