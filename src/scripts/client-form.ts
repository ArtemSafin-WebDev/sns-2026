import { initFieldMasks } from './form-fields';

export function initClientForm(form: HTMLFormElement) {
  const toggles = form.querySelectorAll<HTMLInputElement>('input:is([type="radio"], [type="checkbox])[aria-controls]');
  function updateQuestions() {
    for (const toggle of toggles) {
      const panel = form.querySelector<HTMLElement>(`#${toggle.getAttribute('aria-controls')}`);
      if (!panel) continue;
      panel.hidden = !toggle.checked;
      for (const field of panel.querySelectorAll('input, button')) {
        field.toggleAttribute('disabled', panel.hidden);
      }
    }
  }

  if (toggles.length) {
    form.addEventListener('change', updateQuestions);
    form.addEventListener('reset', () => queueMicrotask(updateQuestions));
    updateQuestions();
  }

  for (const button of form.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    const source = form.querySelector<HTMLElement>(button.dataset.copy!);
    if (!source) continue;
    let index = 1;

    button.addEventListener('click', () => {
      const group = source.cloneNode(true) as HTMLElement;
      group.id = `${source.id}-group-${++index}`;
      const number = group.querySelector('[data-field-index]');
      if (number) number.textContent = String(index);

      for (const field of group.querySelectorAll('[data-field]')) {
        const input = field.querySelector<HTMLInputElement>('[data-field-control]')!;
        const error = field.querySelector<HTMLElement>('[data-field-error]')!;
        input.id = `${input.id.replace(/-1$/, '')}-${index}`;
        input.defaultValue = input.value = '';
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
        field.querySelector('label')!.htmlFor = input.id;
        error.id = `${input.id}-error`;
        error.hidden = true;
        error.textContent = '';
      }

      button.before(group);
      initFieldMasks(group);
      group.querySelector('input')?.focus();
    });
  }
}
