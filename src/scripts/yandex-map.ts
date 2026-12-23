import type { LngLat, YMapLocationRequest } from '@yandex/ymaps3-types';

export function mapLocation(points: { coordinates: LngLat }[], zoom = 14): YMapLocationRequest {
  const longitudes = points.map(({ coordinates }) => coordinates[0]);
  const latitudes = points.map(({ coordinates }) => coordinates[1]);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);

  if (west === east && south === north) return { center: [west, south], zoom };
  return { bounds: [[west, north], [east, south]] };
}

function loadMapApi(url: string): Promise<typeof ymaps3> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.referrerPolicy = 'strict-origin-when-cross-origin';

    const fail = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Failed to load the map API'));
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

export async function createMap(root: HTMLElement, location: YMapLocationRequest) {
  const canvas = root.querySelector<HTMLElement>('[data-map-canvas]')!;
  const zoom = root.querySelector<HTMLElement>('[data-map-zoom]')!;
  const url = root.dataset.mapApiUrl;
  if (!url) throw new Error('Missing data-map-api-url');
  const api = await loadMapApi(url);
  const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer } = api;
  const map = new YMap(canvas, {
    location,
    behaviors: ['drag', 'pinchZoom', 'dblClick'],
    zoomRounding: 'smooth',
  }, [new YMapDefaultSchemeLayer({}), new YMapDefaultFeaturesLayer({})]);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  zoom.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
    button.addEventListener('click', () => {
      map.setLocation({ zoom: map.zoom + Number(button.value), duration: reducedMotion.matches ? 0 : 200 });
    });
  });

  return { map, api };
}
