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
const status = map.querySelector<HTMLElement>('[data-map-status]')!;
const emptyMessage = status.textContent;
const lists = new Map(Array.from(branches.querySelectorAll<HTMLElement>('[data-city-offices]'), list => [list.dataset.cityOffices!, list]));
let selectedList: HTMLElement | undefined;
let offices: Office[] = [];
let renderMap: (() => void) | undefined;
let loadingMap = false;

function updateMap() {
  if (!offices.length) status.textContent = emptyMessage;
  if (renderMap) {
    renderMap();
    return;
  }
  if (loadingMap || !offices.length) return;

  loadingMap = true;
  status.textContent = status.dataset.loadingMessage ?? '';
  void createBranchMap(map, () => offices).then(render => {
    renderMap = render;
  }).catch(() => {
    status.hidden = false;
    status.textContent = offices.length ? status.dataset.errorMessage ?? '' : emptyMessage;
  }).finally(() => {
    loadingMap = false;
  });
}

function selectCity() {
  const selected = city.querySelector<HTMLInputElement>('input:checked');
  const currentList = selected && lists.get(selected.value);
  if (!currentList || currentList === selectedList) return;

  selectedList = currentList;
  for (const list of lists.values()) list.hidden = list !== currentList;
  count.textContent = currentList.dataset.count!;
  offices = readOffices(currentList);
  updateMap();
}

city.addEventListener('change', selectCity);
window.addEventListener('pageshow', selectCity);
selectCity();
