export class FileUpload {
  constructor(root: HTMLElement) {
    const input = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    const selection = root.querySelector<HTMLElement>('[data-file-selection]')!;
    const name = root.querySelector<HTMLElement>('[data-file-name]')!;
    const remove = root.querySelector<HTMLButtonElement>('[data-file-remove]')!;
    const saved = root.querySelector<HTMLInputElement>('[data-file-saved]');
    const drop = root.hasAttribute('data-file-drop');
    const error = root.querySelector<HTMLElement>('[data-field-error]')!;

    function showError(message = '') {
      error.hidden = !message;
      error.textContent = message;
    }

    function update() {
      const file = input.files?.[0];
      if (drop) {
        root.removeAttribute('data-dragging');
        showError();
        if (file && !matchesAccept(file, input.accept)) {
          input.value = '';
          showError('Прикрепите файл в формате ' + input.accept.split(',').join(', ') + '.');
          return;
        }
      }
      const filename = file?.name || (saved && !saved.checked ? saved.dataset.fileSaved : '');
      selection.hidden = !filename;
      name.textContent = filename ?? '';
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
          showError('Прикрепите один файл.');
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

export function matchesAccept(file: File, accept: string) {
  return accept.toLowerCase().split(',').some(entry => {
    const type = entry.trim();
    if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type);
    if (type.endsWith('/*')) return file.type.toLowerCase().startsWith(type.slice(0, -1));
    return file.type.toLowerCase() === type;
  });
}
