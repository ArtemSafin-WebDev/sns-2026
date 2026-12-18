export class ModalController {
  private readonly dialogs = new Map<string, HTMLDialogElement>();
  private readonly closing = new WeakMap<HTMLDialogElement, Promise<void>>();
  private readonly discreteExit = CSS.supports('overlay', 'auto') && CSS.supports('transition-behavior', 'allow-discrete');
  private active?: HTMLDialogElement;
  private opener?: HTMLElement;

  constructor() {
    for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[data-modal]')) {
      this.dialogs.set(dialog.id, dialog);

      dialog.addEventListener('cancel', event => {
        event.preventDefault();
        void this.close(dialog);
      });

      dialog.addEventListener('close', () => {
        if (this.active !== dialog || dialog.open) return;
        this.active = undefined;
        this.opener?.focus({ preventScroll: true });
        this.opener = undefined;
      });

      if (!('closedBy' in HTMLDialogElement.prototype) && dialog.getAttribute('closedby') === 'any') {
        this.enableBackdropDismiss(dialog);
      }
    }

    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const trigger = event.target.closest<HTMLElement>('[data-modal-open]');
      if (trigger && this.dialogs.has(trigger.dataset.modalOpen!)) {
        event.preventDefault();
        const focus = document.activeElement;
        const opener = focus instanceof HTMLElement && focus !== document.body ? focus : trigger;
        void this.show(trigger.dataset.modalOpen!, opener);
      }

      const close = event.target.closest('[data-modal-close]');
      const dialog = close?.closest<HTMLDialogElement>('dialog[data-modal]');
      if (dialog) void this.close(dialog);
    });

    const initial = document.querySelector<HTMLDialogElement>('dialog[data-modal][data-modal-initial]');
    if (initial) void this.show(initial.id);
  }

  async show(id: string, opener?: HTMLElement) {
    const dialog = this.dialogs.get(id);
    if (!dialog || dialog.open) return;

    const previous = this.active ?? Array.from(this.dialogs.values()).find(item => item.open);
    if (previous?.open) {
      this.active = previous;
      await this.close(previous);
      if (this.active !== previous || dialog.open) return;
    } else {
      this.opener = opener;
    }

    this.active = dialog;
    dialog.scrollTop = 0;
    dialog.showModal();
  }

  private close(dialog: HTMLDialogElement) {
    if (this.discreteExit) {
      dialog.close();
      return;
    }

    let exit = this.closing.get(dialog);
    if (!exit) {
      dialog.setAttribute('data-closing', '');
      exit = Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)).then(() => {
        dialog.close();
        dialog.removeAttribute('data-closing');
        this.closing.delete(dialog);
      });
      this.closing.set(dialog, exit);
    }
    return exit;
  }

  private enableBackdropDismiss(dialog: HTMLDialogElement) {
    const isOutside = (event: MouseEvent) => {
      const rect = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom);
    };

    let startedOutside = false;
    dialog.addEventListener('pointerdown', event => {
      startedOutside = isOutside(event);
    });
    dialog.addEventListener('click', event => {
      if (startedOutside && isOutside(event)) void this.close(dialog);
      startedOutside = false;
    });
  }
}
