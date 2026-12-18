import IMask from 'imask';
import { FileUpload, matchesAccept } from './file-upload';
import { RadioSelect } from './radio-select';

type FieldControl = HTMLInputElement | HTMLTextAreaElement;

export function initFormFields() {
  document.querySelectorAll<HTMLElement>('[data-radio-select]').forEach(root => new RadioSelect(root));
  document.querySelectorAll<HTMLElement>('[data-file-upload]').forEach(root => new FileUpload(root));

  for (const input of document.querySelectorAll<HTMLInputElement>('[data-mask="ru-phone"]')) {
    const mask = IMask(input, {
      mask: '+{7} (000) 000-00-00',
      prepare(value, masked) {
        if (masked.unmaskedValue) return value;
        const digits = value.replace(/\D/g, '');
        if (digits.length === 10 && !value.trimStart().startsWith('+')) return `7${digits}`;
        return value.replace(/^\s*8/, '7');
      },
    });
    input.form?.addEventListener('reset', () => queueMicrotask(() => mask.updateValue()));
  }

  for (const counter of document.querySelectorAll<HTMLElement>('[data-field-counter]')) {
    const input = counter.closest('[data-field]')!.querySelector<HTMLTextAreaElement>('textarea')!;
    const update = () => { counter.textContent = `${input.value.length} / ${input.maxLength}`; };
    input.addEventListener('input', update);
    input.form?.addEventListener('reset', () => queueMicrotask(update));
    update();
  }

  for (const form of document.querySelectorAll<HTMLFormElement>('[data-validate-form]')) {
    const validation = new FormValidation(form);
    form.noValidate = true;
    form.addEventListener('submit', event => {
      if (!validation.validate()) event.preventDefault();
    }, { capture: true });
  }
}

function validationMessage(control: FieldControl) {
  const isInput = control instanceof HTMLInputElement;
  const { validity } = control;

  if (validity.valueMissing) {
    if (control.dataset.requiredMessage) return control.dataset.requiredMessage;
    if (isInput && control.type === 'radio') return 'Выберите один из вариантов.';
    return 'Заполните это поле.';
  }
  if (isInput && control.type === 'file' && control.accept && control.files?.length) {
    if (Array.from(control.files).some(file => !matchesAccept(file, control.accept))) {
      return 'Выберите файл одного из указанных форматов.';
    }
  }
  if (control.required && !control.value.trim()) return 'Заполните это поле.';
  if (validity.typeMismatch && isInput && control.type === 'email') return 'Введите корректный электронный адрес.';
  if (validity.patternMismatch && control.dataset.mask === 'ru-phone') return 'Введите российский номер телефона полностью.';
  if (control.maxLength >= 0 && control.value.length > control.maxLength) return `Введите не более ${control.maxLength} символов.`;
  return control.validationMessage;
}

export class FormValidation {
  private readonly fields: FormField[];

  constructor(form: HTMLFormElement) {
    this.fields = Array.from(form.querySelectorAll<HTMLElement>('[data-field]'), root => new FormField(root));
    form.addEventListener('reset', () => queueMicrotask(() => this.fields.forEach(field => field.reset())));
  }

  validate() {
    let firstInvalid: HTMLElement | undefined;
    for (const field of this.fields) {
      if (!field.validate()) firstInvalid ??= field.focusTarget;
    }
    firstInvalid?.focus();
    return !firstInvalid;
  }
}

class FormField {
  readonly focusTarget: HTMLElement;
  private readonly control: FieldControl;
  private readonly error: HTMLElement;
  private edited = false;

  constructor(root: HTMLElement) {
    this.control = root.querySelector<FieldControl>('[data-field-control]')!;
    this.error = root.querySelector<HTMLElement>('[data-field-error]')!;
    this.focusTarget = root.querySelector<HTMLElement>('[data-field-focus]') ?? this.control;

    root.addEventListener('input', () => {
      this.edited = true;
      if (!this.updateValidity() && !this.error.hidden) this.show('');
    });
    root.addEventListener('change', () => {
      this.edited = true;
      if (!this.error.hidden || (this.control instanceof HTMLInputElement && this.control.type === 'file')) this.validate();
      else this.updateValidity();
    });
    root.addEventListener('focusout', event => {
      if (this.edited && !(event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) this.validate();
    });
    this.updateValidity();
  }

  validate() {
    if (!this.control.willValidate) return true;
    const message = this.updateValidity();
    this.show(message);
    return !message;
  }

  reset() {
    this.edited = false;
    this.updateValidity();
    this.show('');
  }

  private updateValidity() {
    this.control.setCustomValidity('');
    const message = validationMessage(this.control);
    this.control.setCustomValidity(message);
    return message;
  }

  private show(message: string) {
    if (message) this.focusTarget.setAttribute('aria-invalid', 'true');
    else this.focusTarget.removeAttribute('aria-invalid');
    this.error.textContent = message;
    this.error.hidden = !message;
  }
}
