export class FileUpload {
  constructor(root: HTMLElement) {
    const input = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    const selection = root.querySelector<HTMLElement>('[data-file-selection]')!;
    if (input.multiple) {
      const template = root.querySelector<HTMLTemplateElement>('[data-file-row]')!;
      initMultipleFiles(input, selection, template);
      return;
    }

    const name = root.querySelector<HTMLElement>('[data-file-name]')!;
    const remove = root.querySelector<HTMLButtonElement>('[data-file-remove]')!;
    const saved = root.querySelector<HTMLInputElement>('[data-file-saved]');
    const drop = root.hasAttribute('data-file-drop');
    const hidePicker = root.classList.contains('file-upload--document');
    const error = root.querySelector<HTMLElement>('[data-field-error]')!;

    function showError(message = '') {
      error.hidden = !message;
      error.textContent = message;
    }

    function update() {
      const file = input.files?.[0];
      const invalid = file && input.accept && !matchesAccept(file, input.accept);
      if (drop) {
        root.removeAttribute('data-dragging');
        showError();
        if (invalid) {
          input.value = '';
          showError(root.dataset.fileTypeMessage);
          return;
        }
      }
      const filename = (!hidePicker || !invalid ? file?.name : undefined) ||
        (saved && !saved.checked ? saved.dataset.fileSaved : '');
      const moveFocus = hidePicker && filename && document.activeElement === input;
      selection.hidden = !filename;
      name.textContent = filename ?? '';
      if (moveFocus) remove.focus({ preventScroll: true });
    }

    if (drop) {
      const dragOver = (event: DragEvent) => {
        if (!event.dataTransfer?.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = selection.hidden ? 'copy' : 'none';
        root.toggleAttribute('data-dragging', !!selection.hidden);
      };
      root.addEventListener('dragenter', dragOver);
      root.addEventListener('dragover', dragOver);
      root.addEventListener('dragleave', event => {
        if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
        root.removeAttribute('data-dragging');
      });
      root.addEventListener('drop', event => {
        event.preventDefault();
        root.removeAttribute('data-dragging');
        const files = event.dataTransfer?.files;
        if (!files?.length || !selection.hidden) return;
        if (files.length > 1) {
          showError(root.dataset.fileCountMessage);
          return;
        }
        input.files = files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }

    input.addEventListener('change', update);
    input.form?.addEventListener('reset', () => queueMicrotask(update));
    remove.addEventListener('click', () => {
      if (saved) saved.checked = true;
      input.value = '';
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.focus();
    });
    update();
  }
}

function initMultipleFiles(input: HTMLInputElement, selection: HTMLElement, template: HTMLTemplateElement) {
  let files = Array.from(input.files ?? []);

  function syncFiles() {
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    input.files = transfer.files;
    render();
  }

  function render() {
    selection.hidden = files.length === 0;
    selection.replaceChildren(...files.map((file, index) => {
      const row = template.content.cloneNode(true) as DocumentFragment;
      row.querySelector('[data-file-name]')!.textContent = file.name;
      const remove = row.querySelector<HTMLButtonElement>('[data-file-remove]')!;
      const label = remove.getAttribute('aria-label');
      if (label) remove.setAttribute('aria-label', label.replace('{name}', () => file.name));
      remove.addEventListener('click', () => {
        files.splice(index, 1);
        syncFiles();
        selection.parentElement?.dispatchEvent(new Event('change', { bubbles: true }));
        const remaining = selection.querySelectorAll<HTMLButtonElement>('[data-file-remove]');
        const next = remaining[Math.min(index, remaining.length - 1)] ?? input;
        next.focus();
      });
      return row;
    }));
  }

  input.addEventListener('change', () => {
    files.push(...Array.from(input.files ?? []));
    syncFiles();
  });
  input.form?.addEventListener('reset', () => queueMicrotask(() => {
    files = Array.from(input.files ?? []);
    render();
  }));
  render();
}

export function matchesAccept(file: File, accept: string) {
  return accept.toLowerCase().split(',').some(entry => {
    const type = entry.trim();
    if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type);
    if (type.endsWith('/*')) return file.type.toLowerCase().startsWith(type.slice(0, -1));
    return file.type.toLowerCase() === type;
  });
}
