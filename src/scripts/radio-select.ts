export class RadioSelect {
  private readonly trigger: HTMLButtonElement;
  private readonly label: HTMLElement;
  private readonly options: HTMLElement;
  private readonly radios: HTMLInputElement[];
  private readonly nativePopover: boolean;
  private listeners?: AbortController;

  constructor(private readonly root: HTMLElement) {
    this.trigger = root.querySelector<HTMLButtonElement>('[data-select-trigger]')!;
    this.label = root.querySelector<HTMLElement>('[data-select-value]')!;
    this.options = root.querySelector<HTMLElement>('[data-select-options]')!;
    this.radios = Array.from(this.options.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    this.nativePopover = typeof this.options.showPopover === 'function';
    if (this.nativePopover) this.options.setAttribute('popover', 'manual');

    this.trigger.addEventListener('click', () => {
      if (this.listeners) this.close();
      else this.open();
    });
    this.trigger.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      this.open(event.key === 'ArrowUp' ? this.radios.at(-1) : this.radios[0]);
    });

    this.options.addEventListener('click', event => {
      if (event.target instanceof HTMLInputElement) this.close(true);
    });
    this.options.addEventListener('change', this.updateValue);
    this.options.addEventListener('keydown', this.handleOptionKey);

    root.addEventListener('focusout', event => {
      if (event.relatedTarget instanceof Node && !root.contains(event.relatedTarget)) this.close();
    });
    root.closest('dialog')?.addEventListener('close', () => this.close());
    this.trigger.form?.addEventListener('reset', () => {
      this.close();
      queueMicrotask(this.updateValue);
    });
    this.updateValue();
  }

  private get selected() {
    return this.radios.find(radio => radio.checked);
  }

  private readonly updateValue = () => {
    this.label.textContent = this.selected?.labels?.[0]?.textContent?.trim() || this.label.dataset.placeholder!;
  };

  private open(initial = this.radios[0]) {
    if (this.listeners) return;
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    this.options.hidden = false;
    if (this.nativePopover) {
      this.options.showPopover();
      this.position();
      window.addEventListener('resize', this.position, { signal });
      document.addEventListener('scroll', this.onScroll, { capture: true, signal });
      window.visualViewport?.addEventListener('resize', this.position, { signal });
      window.visualViewport?.addEventListener('scroll', this.position, { signal });
      this.root.closest('dialog')?.addEventListener('transitionend', this.position, { signal });
    }

    this.trigger.setAttribute('aria-expanded', 'true');
    const focused = this.selected ?? initial;
    focused?.focus({ preventScroll: true });
    if (this.options.scrollHeight > this.options.clientHeight) focused?.scrollIntoView({ block: 'nearest' });

    document.addEventListener('pointerdown', event => {
      if (event.target instanceof Node && !this.root.contains(event.target)) this.close();
    }, { signal });
  }

  private close(restoreFocus = false) {
    if (!this.listeners) return;
    this.listeners.abort();
    this.listeners = undefined;
    this.trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) this.trigger.focus({ preventScroll: true });
    if (this.nativePopover) this.options.hidePopover();
    this.options.hidden = true;
  }

  private readonly handleOptionKey = (event: KeyboardEvent) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') event.target.click();
      else this.close(true);
      return;
    }

    const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (direction === undefined) return;
    event.preventDefault();
    const index = this.radios.indexOf(event.target);
    const next = this.radios[(index + direction + this.radios.length) % this.radios.length];
    next.focus();
    if (next.checked) return;
    next.checked = true;
    next.dispatchEvent(new Event('change', { bubbles: true }));
  };

  private readonly onScroll = (event: Event) => {
    if (event.target !== this.options) this.position();
  };

  private readonly position = () => {
    const rect = this.trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? document.documentElement.clientHeight);
    const above = rect.top - top;
    const below = bottom - rect.bottom;
    const opensAbove = this.options.scrollHeight > below && above > below;
    this.options.toggleAttribute('data-above', opensAbove);
    this.options.style.setProperty('--select-left', `${rect.left}px`);
    this.options.style.setProperty('--select-width', `${rect.width}px`);
    this.options.style.setProperty('--select-edge', `${opensAbove ? document.documentElement.clientHeight - rect.top : rect.bottom}px`);
    this.options.style.setProperty('--select-space', `${Math.max(0, opensAbove ? above : below)}px`);
  };
}
