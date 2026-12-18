export function initHeader(header: HTMLElement) {
  const toggle = header.querySelector<HTMLButtonElement>('.menu-toggle')!;
  const menu = header.querySelector<HTMLElement>('#menu')!;
  const groups = header.querySelectorAll('details');
  const background = document.querySelectorAll<HTMLElement>('main, footer');
  const dialog = document.querySelector<HTMLDialogElement>('#search')!;
  const input = dialog.querySelector('input')!;
  const results = dialog.querySelector('.search__results')!;
  const links = header.querySelectorAll<HTMLAnchorElement>('.site-nav a, .site-header__contacts a');

  if (header.classList.contains('site-header--inner')) {
    const updateScrolledState = () => header.classList.toggle('site-header--scrolled', window.scrollY > 0);
    window.addEventListener('scroll', updateScrolledState, { passive: true });
    updateScrolledState();
  }

  function closeMenu() {
    header.classList.remove('site-header--open');
    toggle.setAttribute('aria-expanded', 'false');
    groups.forEach(group => group.open = false);
    background.forEach(element => element.inert = false);
  }

  toggle.addEventListener('click', () => {
    if (header.classList.contains('site-header--open')) {
      closeMenu();
      return;
    }
    header.classList.add('site-header--open');
    toggle.setAttribute('aria-expanded', 'true');
    menu.scrollTop = 0;
    groups.forEach(group => group.open = false);
    background.forEach(element => element.inert = true);
    menu.querySelector('summary')?.focus({ preventScroll: true });
  });

  groups.forEach(group => group.addEventListener('toggle', () => {
    if (group.open) groups.forEach(other => {
      if (group !== other) other.open = false;
    });
  }));

  document.addEventListener('click', event => {
    const target = event.target as Element;
    if (target.closest('dialog[data-modal]')) return;
    if (target.closest('a')) {
      if (target.closest('[data-modal-open]') && header.classList.contains('site-header--open')) {
        toggle.focus({ preventScroll: true });
      }
      closeMenu();
      dialog.close();
    } else if (!target.closest('details, .site-header--open') && !dialog.open) {
      closeMenu();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      if (header.classList.contains('site-header--open')) toggle.focus();
      closeMenu();
    }
  });
  new ResizeObserver(() => {
    if (!toggle.offsetWidth) closeMenu();
  }).observe(toggle);

  function filter() {
    results.replaceChildren();
    const query = input.value.toLowerCase().trim();
    links.forEach(link => {
      if (link.textContent?.toLowerCase().includes(query)) results.append(link.cloneNode(true));
    });
    if (!results.childElementCount) results.textContent = 'Разделы не найдены';
  }
  input.addEventListener('input', filter);
  header.querySelector('[aria-controls="search"]')!.addEventListener('click', () => {
    input.value = '';
    filter();
    dialog.showModal();
  });
}
