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
        const returnFocus = dialog.dataset.modalReturnFocus;
        const target = returnFocus ? document.getElementById(returnFocus) : null;
        if (target) target.focus();
        else this.opener?.focus({ preventScroll: true });
        this.opener = undefined;
      });

      this.enableOutsideDismiss(dialog);
      this.enableSwipeDismiss(dialog);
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
    dialog.showModal();
    dialog.scrollTop = 0;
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

  private enableOutsideDismiss(dialog: HTMLDialogElement) {
    const panel = dialog.querySelector<HTMLElement>('.modal__panel')!;
    const isOutside = (event: MouseEvent) => {
      const rect = panel.getBoundingClientRect();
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

  private enableSwipeDismiss(dialog: HTMLDialogElement) {
    const area = dialog.querySelector<HTMLElement>('[data-modal-swipe]')!;
    const panel = area.parentElement!;
    let gesture: { id: number; x: number; y: number; start: number; direction?: 'down' | 'other' } | undefined;
    let suppressClick = false;

    function resetDrag() {
      gesture = undefined;
      dialog.removeAttribute('data-dragging');
      panel.style.removeProperty('--modal-drag');
    }

    area.addEventListener('pointerdown', event => {
      if (!event.isPrimary) return;
      suppressClick = false;
      if (event.pointerType === 'mouse' || getComputedStyle(area).touchAction !== 'none') return;

      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, start: event.timeStamp };
      (event.target as Element).setPointerCapture(event.pointerId);
    });

    area.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const horizontal = Math.abs(event.clientX - gesture.x);
      const vertical = event.clientY - gesture.y;

      if (!gesture.direction) {
        if (Math.max(horizontal, Math.abs(vertical)) < 8) return;
        suppressClick = true;
        gesture.direction = vertical > horizontal ? 'down' : 'other';
      }

      if (gesture.direction !== 'down') return;
      dialog.setAttribute('data-dragging', '');
      panel.style.setProperty('--modal-drag', `0 ${Math.max(0, vertical)}px`);
    });

    area.addEventListener('pointerup', event => {
      if (gesture?.id !== event.pointerId) return;
      const distance = event.clientY - gesture.y;
      const velocity = distance / Math.max(1, event.timeStamp - gesture.start);
      const dismiss = gesture.direction === 'down' && (distance >= 72 || (distance >= 32 && velocity > .5));
      resetDrag();
      if (!dismiss) return;

      const exitOffset = dialog.clientHeight - panel.offsetTop + dialog.scrollTop;
      panel.style.setProperty('--modal-exit-y', `${exitOffset}px`);
      void this.close(dialog);
      void Promise.allSettled(panel.getAnimations().map(animation => animation.finished)).then(() => {
        panel.style.removeProperty('--modal-exit-y');
      });
    });

    function cancelDrag(event: PointerEvent) {
      if (gesture?.id === event.pointerId) resetDrag();
    }

    area.addEventListener('pointercancel', cancelDrag);
    area.addEventListener('lostpointercapture', cancelDrag);
    area.addEventListener('click', event => {
      if (!suppressClick || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }, { capture: true });

    dialog.addEventListener('close', resetDrag);
  }
}
