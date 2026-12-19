import type { LngLat } from '@yandex/ymaps3-types';
import { createMap, mapLocation } from './yandex-map';

type Office = { name: string; coordinates: LngLat };

function readOffices(list: HTMLElement): Office[] {
  return Array.from(list.querySelectorAll<HTMLElement>('[data-coordinates]')).flatMap(card => {
    const [longitude, latitude] = card.dataset.coordinates!.split(',').map(Number);
    if (!(Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90)) return [];

    return [{ name: card.querySelector('[data-office-name]')!.textContent!.trim(), coordinates: [longitude, latitude] }];
  });
}

async function createBranchMap(root: HTMLElement, getOffices: () => Office[]) {
  const canvas = root.querySelector<HTMLElement>('[data-map-canvas]')!;
  const status = root.querySelector<HTMLElement>('[data-map-status]')!;
  const zoom = root.querySelector<HTMLElement>('[data-map-zoom]')!;
  const markerTemplate = root.querySelector<HTMLTemplateElement>('[data-map-marker]')!;
  const { map, api: { YMapMarker } } = await createMap(root, mapLocation(getOffices()));
  let pins: InstanceType<typeof YMapMarker>[] = [];

  function fitOffices() {
    const offices = getOffices();
    if (!offices.length) return;

    const inset = Math.round(canvas.clientHeight * .15);
    map.update({ margin: [inset + 10, inset, inset, inset], location: mapLocation(offices) });
  }

  function renderOffices() {
    pins.forEach(pin => map.removeChild(pin));
    const offices = getOffices();
    status.hidden = Boolean(offices.length);
    zoom.hidden = !offices.length;
    canvas.style.visibility = offices.length ? '' : 'hidden';
    pins = offices.map(({ name, coordinates }) => {
      const element = markerTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
      element.setAttribute('aria-label', name);

      const pin = new YMapMarker({ coordinates }, element);
      map.addChild(pin);
      return pin;
    });

    fitOffices();
  }

  new ResizeObserver(fitOffices).observe(canvas);
  renderOffices();
  return renderOffices;
}

const branches = document.querySelector<HTMLElement>('[data-branches]')!;
const city = branches.querySelector<HTMLElement>('[data-branch-city]')!;
const count = branches.querySelector<HTMLElement>('[data-branch-count]')!;
const map = branches.querySelector<HTMLElement>('[data-branch-map]')!;
const lists = new Map(Array.from(branches.querySelectorAll<HTMLElement>('[data-city-offices]'), list => [list.dataset.cityOffices!, list]));
let offices: Office[] = [];
let renderMap: (() => void) | undefined;

function selectCity() {
  const selected = city.querySelector<HTMLInputElement>('input:checked');
  const currentList = selected && lists.get(selected.value);
  if (!currentList) return;

  for (const list of lists.values()) list.hidden = list !== currentList;
  count.textContent = currentList.dataset.count!;
  offices = readOffices(currentList);
  renderMap?.();
}

city.addEventListener('change', selectCity);
window.addEventListener('pageshow', selectCity);
selectCity();

const status = map.querySelector<HTMLElement>('[data-map-status]')!;
status.textContent = 'Загружаем карту…';
void createBranchMap(map, () => offices).then(render => {
  renderMap = render;
}).catch(() => {
  status.hidden = false;
  status.textContent = 'Карта недоступна. Адреса филиалов можно открыть в Яндекс Картах.';
});
