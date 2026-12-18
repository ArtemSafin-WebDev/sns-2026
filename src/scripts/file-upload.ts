export class FileUpload {
  constructor(root: HTMLElement) {
    const input = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    const selection = root.querySelector<HTMLElement>('[data-file-selection]')!;
    const name = root.querySelector<HTMLElement>('[data-file-name]')!;
    const remove = root.querySelector<HTMLButtonElement>('[data-file-remove]')!;

    function update() {
      const file = input.files?.[0];
      selection.hidden = !file;
      name.textContent = file?.name ?? '';
    }

    input.addEventListener('change', update);
    input.form?.addEventListener('reset', () => queueMicrotask(update));
    remove.addEventListener('click', () => {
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
