export function initCitySelection(header: HTMLElement) {
  const trigger = header.querySelector<HTMLElement>('#header-city-trigger')!;
  const popover = header.querySelector<HTMLElement>('#city-confirmation');
  const dialog = document.querySelector<HTMLDialogElement>('#city-selection')!;
  const input = dialog.querySelector<HTMLInputElement>('.city-dialog__input')!;
  const viewport = dialog.querySelector<HTMLElement>('.city-dialog__scroll')!;
  const empty = dialog.querySelector<HTMLElement>('.city-dialog__empty')!;

  if (popover) {
    const dismiss = (restoreFocus: boolean) => {
      popover.hidden = true;
      if (restoreFocus) trigger.focus({ preventScroll: true });
    };

    popover.querySelector('[data-city-dismiss]')?.addEventListener('click', () => dismiss(true));
    popover.querySelector('[data-modal-open]')?.addEventListener('click', () => dismiss(false));
    document.addEventListener('click', event => {
      if (!popover.contains(event.target as Node)) dismiss(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || popover.hidden || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      dismiss(popover.contains(document.activeElement));
    });
  }

  const normalize = (value: string) => value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const cities = Array.from(dialog.querySelectorAll<HTMLElement>('[data-city-item]'), item => ({
    item,
    name: normalize(item.querySelector('[data-city-name]')!.textContent ?? ''),
  }));

  function updateScrollFade() {
    viewport.toggleAttribute('data-scroll-before', viewport.scrollTop > 1);
    viewport.toggleAttribute('data-scroll-after', viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - 1);
  }

  function filterCities() {
    const query = normalize(input.value);
    let hasMatches = false;
    for (const { item, name } of cities) {
      const matches = name.includes(query);
      item.hidden = !matches;
      hasMatches ||= matches;
    }
    empty.textContent = hasMatches ? '' : empty.dataset.emptyMessage ?? '';
    viewport.scrollTop = 0;
    updateScrollFade();
  }

  input.addEventListener('input', filterCities);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    input.value = '';
    filterCities();
  });
  viewport.addEventListener('scroll', updateScrollFade, { passive: true });
  new ResizeObserver(updateScrollFade).observe(viewport);
}
