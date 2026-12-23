import IMask from 'imask';
import { FileUpload, matchesAccept } from './file-upload';
import { RadioSelect } from './radio-select';

type FieldControl = HTMLInputElement | HTMLTextAreaElement;

export function initFormFields() {
  document.querySelectorAll<HTMLElement>('[data-radio-select]').forEach(root => new RadioSelect(root));
  document.querySelectorAll<HTMLElement>('[data-file-upload]').forEach(root => new FileUpload(root));

  initFieldMasks(document);

  for (const counter of document.querySelectorAll<HTMLElement>('[data-field-counter]')) {
    const input = counter.closest('[data-field]')!.querySelector<HTMLTextAreaElement>('textarea')!;
    const update = () => { counter.textContent = `${input.value.length} / ${input.maxLength}`; };
    input.addEventListener('input', update);
    input.form?.addEventListener('reset', () => queueMicrotask(update));
    update();
  }

  const messages = document.querySelector<HTMLElement>('[data-form-messages]')?.dataset ?? {};
  for (const form of document.querySelectorAll<HTMLFormElement>('[data-validate-form]')) {
    const validation = new FormValidation(form, messages);
    form.noValidate = true;
    form.addEventListener('submit', event => {
      if (!validation.validate()) event.preventDefault();
    }, { capture: true });
  }
}

function maskDigits(input: HTMLInputElement) {
  // При вставке браузер применяет maxlength до удаления пробелов и разделителей.
  const limit = input.maxLength;
  if (limit < 0) return IMask(input, { mask: /^\d*$/ });
  input.removeAttribute('maxlength');
  return IMask(input, { mask: '0'.repeat(limit) });
}

function maskPhone(input: HTMLInputElement) {
  return IMask(input, {
    mask: '+{7} (000) 000-00-00',
    prepare(value, masked) {
      if (masked.unmaskedValue) return value;
      const digits = value.replace(/\D/g, '');
      if (digits.length === 10 && !value.trimStart().startsWith('+')) return `7${digits}`;
      return value.replace(/^\s*8/, '7');
    },
  });
}

export function initFieldMasks(root: ParentNode) {
  for (const input of root.querySelectorAll<HTMLInputElement>('[data-mask="digits"], [data-mask="ru-phone"]')) {
    const mask = input.dataset.mask === 'digits' ? maskDigits(input) : maskPhone(input);
    input.form?.addEventListener('reset', () => queueMicrotask(() => mask.updateValue()));
  }
}

function validationMessage(control: FieldControl, messages: DOMStringMap) {
  const isInput = control instanceof HTMLInputElement;
  const { validity } = control;
  const required = control.dataset.requiredMessage ?? messages.required;

  if (validity.valueMissing || (control.required && !control.value.trim())) {
    const message = isInput && control.type === 'radio'
      ? control.dataset.requiredMessage ?? messages.requiredOption
      : required;
    return message ?? control.validationMessage;
  }
  if (isInput && control.type === 'file' && control.accept && control.files?.length) {
    if (Array.from(control.files).some(file => !matchesAccept(file, control.accept))) {
      return messages.fileFormat ?? control.validationMessage;
    }
  }
  if (validity.typeMismatch && isInput && control.type === 'email') return messages.email ?? control.validationMessage;
  if (validity.patternMismatch && control.dataset.mask === 'ru-phone') return messages.phone ?? control.validationMessage;
  if (control.maxLength >= 0 && control.value.length > control.maxLength) {
    return messages.maxLength?.replace('{max}', String(control.maxLength)) ?? control.validationMessage;
  }
  return control.validationMessage;
}

class FormValidation {
  private readonly fields: FormField[];

  constructor(form: HTMLFormElement, messages: DOMStringMap) {
    this.fields = Array.from(form.querySelectorAll<HTMLElement>('[data-field]'), root => new FormField(root, messages));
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
  private validationStarted = false;

  constructor(root: HTMLElement, private readonly messages: DOMStringMap) {
    this.control = root.querySelector<FieldControl>('[data-field-control]')!;
    this.error = root.querySelector<HTMLElement>('[data-field-error]')!;
    this.focusTarget = root.querySelector<HTMLElement>('[data-field-focus]') ?? this.control;
    this.focusTarget.setAttribute('aria-invalid', 'false');

    root.addEventListener('input', () => {
      if (!this.validationStarted) return;
      const message = this.updateValidity();
      if (!this.error.hidden) this.show(message);
    });

    if (this.control.matches('[type="checkbox"], [type="radio"], [type="file"]')) {
      root.addEventListener('change', () => {
        if (this.validationStarted) this.validate();
      });
    }
  }

  validate() {
    this.validationStarted = true;
    if (!this.control.willValidate) return true;
    const message = this.updateValidity();
    this.show(message);
    return !message;
  }

  reset() {
    this.validationStarted = false;
    this.control.setCustomValidity('');
    this.show('');
  }

  private updateValidity() {
    this.control.setCustomValidity('');
    const message = validationMessage(this.control, this.messages);
    this.control.setCustomValidity(message);
    return message;
  }

  private show(message: string) {
    if (message === this.error.textContent) return;

    this.error.textContent = message;
    this.error.hidden = !message;
    this.focusTarget.setAttribute('aria-invalid', message ? 'true' : 'false');

    const descriptions = (this.focusTarget.getAttribute('aria-describedby') ?? '').split(/\s+/)
      .filter(id => id && id !== this.error.id);
    if (message) descriptions.push(this.error.id);
    if (descriptions.length) this.focusTarget.setAttribute('aria-describedby', descriptions.join(' '));
    else this.focusTarget.removeAttribute('aria-describedby');
  }
}
