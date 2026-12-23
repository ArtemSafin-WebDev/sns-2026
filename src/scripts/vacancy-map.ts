import type { LngLat } from '@yandex/ymaps3-types';
import { createMap, mapLocation } from './yandex-map';

type VacancyCity = { coordinates: LngLat; count: number; template: HTMLTemplateElement };

export async function initVacancyMap(root: HTMLElement) {
  const canvas = root.querySelector<HTMLElement>('[data-map-canvas]')!;
  const status = root.querySelector<HTMLElement>('[data-map-status]')!;
  const zoom = root.querySelector<HTMLElement>('[data-map-zoom]')!;
  const popup = root.querySelector<HTMLElement>('.job-popup')!;
  const pin = root.querySelector<HTMLTemplateElement>('[data-map-pin]')!.content.querySelector('button')!;
  const points = Array.from(root.querySelectorAll<HTMLTemplateElement>('[data-map-point]'), template => {
    const [lon, lat] = template.dataset.coordinates!.split(',').map(Number);
    return { coordinates: [lon, lat] as LngLat, count: Number(template.dataset.count), template };
  });
  const center = root.dataset.mapCenter!.split(',').map(Number) as LngLat;
  const { api, map } = await createMap(root, { center, zoom: Number(root.dataset.mapZoomLevel) });
  let active: HTMLButtonElement | undefined;

  function closePopup() {
    active?.setAttribute('aria-expanded', 'false');
    active = undefined;
    popup.hidden = true;
  }

  function openPopup(button: HTMLButtonElement, point: VacancyCity) {
    const toggle = active === button;
    closePopup();
    if (toggle) return;
    active = button;
    button.setAttribute('aria-expanded', 'true');
    popup.replaceChildren(point.template.content.cloneNode(true));
    popup.hidden = false;
    const pin = button.getBoundingClientRect();
    const area = canvas.getBoundingClientRect();
    const gap = pin.width / 6;
    const right = pin.right - area.left + gap;
    const left = right + popup.offsetWidth < area.width ? right : pin.left - area.left - gap - popup.offsetWidth;
    const top = pin.bottom - area.top - popup.offsetHeight + pin.height / 3;
    const maxTop = area.height - popup.offsetHeight - pin.height;
    popup.style.setProperty('--popup-x', Math.max(gap, left) + 'px');
    popup.style.setProperty('--popup-y', Math.max(gap, Math.min(top, maxTop)) + 'px');
    popup.querySelector<HTMLElement>('.job-popup__show')!.focus({ preventScroll: true });
  }

  document.addEventListener('pointerdown', event => {
    if (active && event.target instanceof Node && !active.contains(event.target) && !popup.contains(event.target)) closePopup();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) {
      active.focus({ preventScroll: true });
      closePopup();
    }
  });

  const markers: InstanceType<typeof api.YMapMarker>[] = [];
  let lastZoom = -1;

  function renderPins() {
    const level = Math.round(map.zoom * 2) / 2;
    if (level === lastZoom) return;
    closePopup();
    lastZoom = level;
    markers.forEach(marker => map.removeChild(marker));
    markers.length = 0;

    // В обзорном масштабе объединяем близкие города, чтобы метки не перекрывались.
    const distance = parseFloat(getComputedStyle(document.documentElement).fontSize) * 5 / 2 ** (level + 7);
    const groups: { x: number; y: number; cities: VacancyCity[] }[] = [];
    for (const point of points) {
      const { x, y } = map.projection.toWorldCoordinates(point.coordinates);
      const group = groups.find(item => Math.hypot(x - item.x, y - item.y) < distance);
      if (group) group.cities.push(point);
      else groups.push({ x, y, cities: [point] });
    }

    for (const { cities } of groups) {
      const point = cities[0];
      const count = cities.reduce((sum, city) => sum + city.count, 0);
      const button = pin.cloneNode(true) as HTMLButtonElement;
      button.textContent = String(count);
      if (cities.length === 1) {
        button.setAttribute('aria-label', point.template.content.querySelector('h3')!.textContent!);
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', popup.id);
        button.addEventListener('click', () => openPopup(button, point));
      } else {
        const label = root.dataset.mapClusterLabel?.replace('{count}', String(count));
        if (label) button.setAttribute('aria-label', label);
        button.addEventListener('click', () => map.setLocation(mapLocation(cities)));
      }
      const marker = new api.YMapMarker({ coordinates: point.coordinates, hideOutsideViewport: true }, button);
      map.addChild(marker);
      markers.push(marker);
    }
  }

  map.addChild(new api.YMapListener({ onUpdate: renderPins, onActionStart: closePopup, onResize: closePopup }));
  status.hidden = true;
  zoom.hidden = false;
  renderPins();
}
