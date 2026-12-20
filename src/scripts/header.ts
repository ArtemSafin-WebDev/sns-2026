import { initCitySelection } from './city-selection';

export function initHeader(header: HTMLElement) {
  const toggle = header.querySelector<HTMLButtonElement>('.menu-toggle')!;
  const menu = header.querySelector<HTMLElement>('#menu')!;
  const language = header.querySelector<HTMLDetailsElement>('.language')!;
  const searchTrigger = header.querySelector<HTMLAnchorElement>('.site-header__search')!;
  const groups = [...header.querySelectorAll('details')];
  const background = document.querySelectorAll<HTMLElement>('main, footer');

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

  initHeaderSearch(searchTrigger, closeMenu);
  initCitySelection(header);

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

  const isDesktopMouse = (event: PointerEvent) => event.pointerType === 'mouse' && !toggle.offsetWidth;

  groups.forEach(group => {
    const summary = group.querySelector('summary')!;
    let closeTimer: number | undefined;

    group.addEventListener('toggle', () => {
      if (group.open) groups.forEach(other => {
        if (group !== other) other.open = false;
      });
    });

    group.addEventListener('pointerenter', event => {
      if (!isDesktopMouse(event)) return;
      window.clearTimeout(closeTimer);
      group.open = true;
    });

    group.addEventListener('pointerleave', event => {
      if (!isDesktopMouse(event)) return;
      closeTimer = window.setTimeout(() => {
        if (!toggle.offsetWidth && !group.querySelector(':focus-visible')) group.open = false;
      }, 120);
    });

    group.addEventListener('focusout', event => {
      if (!toggle.offsetWidth && !group.matches(':hover') && !group.contains(event.relatedTarget as Node | null)) {
        group.open = false;
      }
    });

    summary.addEventListener('click', event => {
      if (group.open && isDesktopMouse(event)) event.preventDefault();
    });
  });

  document.addEventListener('click', event => {
    const target = event.target as Element;
    if (target.closest('dialog')) return;
    if (!language.contains(target)) language.open = false;
    if (target.closest('a')) {
      if (target.closest('[data-modal-open]') && header.classList.contains('site-header--open')) {
        toggle.focus({ preventScroll: true });
      }
      closeMenu();
    } else if (!target.closest('details, .site-header--open')) {
      closeMenu();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      const mobile = Boolean(toggle.offsetWidth);
      const group = groups.find(group => group.open && (group === language || !mobile));
      if (group) {
        const hadFocus = group.contains(document.activeElement);
        group.open = false;
        if (mobile || hadFocus) group.querySelector('summary')?.focus();
        return;
      }
      if (header.classList.contains('site-header--open')) toggle.focus();
      closeMenu();
    }
  });
  new ResizeObserver(() => {
    if (!toggle.offsetWidth) closeMenu();
  }).observe(toggle);
}

function initHeaderSearch(trigger: HTMLAnchorElement, closeMenu: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#header-search')!;
  const form = dialog.querySelector('form')!;
  const input = form.querySelector('input')!;
  const close = form.querySelector<HTMLButtonElement>('.search-panel__close')!;
  let pressedBackdrop = false;

  trigger.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closeMenu();
    dialog.showModal();
  });

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('pointerdown', event => {
    pressedBackdrop = event.target === dialog;
  });
  dialog.addEventListener('click', event => {
    if (pressedBackdrop && event.target === dialog) dialog.close();
    pressedBackdrop = false;
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) trigger.focus({ preventScroll: true });
  });

  input.addEventListener('keydown', event => {
    // В некоторых браузерах Escape сначала очищает поле типа search.
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      dialog.close();
    }
  });

  form.addEventListener('submit', event => {
    input.value = input.value.trim();
    if (!input.value) {
      event.preventDefault();
      input.reportValidity();
    }
  });
}
