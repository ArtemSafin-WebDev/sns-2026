import type { LngLat, YMapLocationRequest } from '@yandex/ymaps3-types';

const MAP_KEY = import.meta.env.VITE_YANDEX_MAPS_KEY || '83ad438c-b8e6-4cce-80e0-845e96b01225';

type Office = { name: string; coordinates: LngLat };

function readOffices(list: HTMLElement): Office[] {
  return Array.from(list.querySelectorAll<HTMLElement>('[data-coordinates]')).flatMap(card => {
    const [longitude, latitude] = card.dataset.coordinates!.split(',').map(Number);
    if (!(Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90)) return [];

    return [{ name: card.querySelector('[data-office-name]')!.textContent!.trim(), coordinates: [longitude, latitude] }];
  });
}

function locateOffices(offices: Office[]): YMapLocationRequest {
  const longitudes = offices.map(({ coordinates }) => coordinates[0]);
  const latitudes = offices.map(({ coordinates }) => coordinates[1]);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);

  if (west === east && south === north) return { center: [west, south], zoom: 14 };
  return { bounds: [[west, north], [east, south]] };
}

function loadMapApi(): Promise<typeof ymaps3> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const url = new URL('https://api-maps.yandex.ru/v3/');
    url.search = new URLSearchParams({ apikey: MAP_KEY, lang: 'ru_RU' }).toString();
    script.src = url.href;
    script.referrerPolicy = 'strict-origin-when-cross-origin';

    const fail = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Не удалось загрузить Яндекс Карты'));
    };
    const timeout = window.setTimeout(fail, 10000);

    script.addEventListener('error', fail, { once: true });
    script.addEventListener('load', () => {
      if (typeof ymaps3 === 'undefined') {
        fail();
        return;
      }

      void ymaps3.ready.then(() => {
        window.clearTimeout(timeout);
        resolve(ymaps3);
      }, fail);
    }, { once: true });
    document.head.append(script);
  });
}

async function createBranchMap(root: HTMLElement, getOffices: () => Office[]) {
  const canvas = root.querySelector<HTMLElement>('[data-map-canvas]')!;
  const status = root.querySelector<HTMLElement>('[data-map-status]')!;
  const zoom = root.querySelector<HTMLElement>('[data-map-zoom]')!;
  const markerTemplate = root.querySelector<HTMLTemplateElement>('[data-map-marker]')!;
  const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer, YMapMarker } = await loadMapApi();
  const map = new YMap(canvas, {
    location: locateOffices(getOffices()),
    behaviors: ['drag', 'pinchZoom', 'dblClick'],
    zoomRounding: 'smooth',
  }, [new YMapDefaultSchemeLayer({}), new YMapDefaultFeaturesLayer({})]);

  let pins: InstanceType<typeof YMapMarker>[] = [];

  function fitOffices() {
    const offices = getOffices();
    if (!offices.length) return;

    const inset = Math.round(canvas.clientHeight * .15);
    map.update({ margin: [inset + 10, inset, inset, inset], location: locateOffices(offices) });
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

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  zoom.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
    button.addEventListener('click', () => {
      map.setLocation({ zoom: map.zoom + Number(button.value), duration: reducedMotion.matches ? 0 : 200 });
    });
  });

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
