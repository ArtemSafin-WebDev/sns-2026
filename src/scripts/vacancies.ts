import { initVacancyMap } from './vacancy-map';

const sidebar = document.querySelector<HTMLElement>('.job-catalog__sidebar')!;
const sheet = document.querySelector<HTMLDialogElement>('#job-filters')!;
const panel = sheet.querySelector<HTMLElement>('.modal__panel')!;
const filters = document.querySelector<HTMLFormElement>('#job-filter-form')!;

function placeFilters() {
  const mobile = !sidebar.offsetWidth;
  if (!mobile && sheet.open) sheet.close();
  const target = mobile ? panel : sidebar;
  if (filters.parentElement !== target) target.append(filters);
}

placeFilters();
new ResizeObserver(placeFilters).observe(sidebar);

const modes = document.querySelectorAll<HTMLButtonElement>('.job-view [data-view]');
const list = document.querySelector<HTMLElement>('.job-catalog__listing')!;
const map = document.querySelector<HTMLElement>('[data-job-map]')!;
const status = map.querySelector<HTMLElement>('[data-map-status]')!;
const loadingMessage = status.textContent;
let initialized = false;

for (const button of modes) {
  button.addEventListener('click', () => {
    for (const mode of modes) mode.setAttribute('aria-pressed', String(mode === button));
    list.hidden = button.dataset.view === 'map';
    map.hidden = !list.hidden;
    if (!map.hidden && !initialized) {
      initialized = true;
      status.textContent = loadingMessage;
      void initVacancyMap(map).catch(() => {
        initialized = false;
        status.textContent = status.dataset.errorMessage ?? '';
      });
    }
  });
}
