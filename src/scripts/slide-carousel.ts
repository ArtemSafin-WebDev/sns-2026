import Swiper from 'swiper';
import { Navigation } from 'swiper/modules';

export function initSlideCarousel(
  element: HTMLElement,
  controls: HTMLElement,
  reducedMotion: MediaQueryList,
  slidesPerView: 1 | 'auto' = 1,
) {
  const counter = controls.querySelector('.slider-nav__counter')!;
  const previous = controls.querySelector<HTMLButtonElement>('.slider-nav__prev')!;
  const next = controls.querySelector<HTMLButtonElement>('.slider-nav__next')!;
  const format = (page: number) => String(page).padStart(2, '0');

  function update(slider: Swiper) {
    const total = slider.snapGrid.length;
    const index = slider.snapIndex;
    controls.hidden = slider.isLocked;
    slider.allowTouchMove = !slider.isLocked;
    counter.textContent = format(index + 1) + ' / ' + format(total);
    controls.style.setProperty('--progress', String(index / Math.max(1, total - 1)));
    if (slidesPerView === 1) {
      slider.slides.forEach((slide, position) => {
        slide.inert = position !== slider.activeIndex;
      });
    }
  }

  const slider = new Swiper(element, {
    modules: [Navigation],
    slidesPerView,
    watchOverflow: true,
    speed: reducedMotion.matches ? 0 : 400,
    navigation: { prevEl: previous, nextEl: next },
    on: { init: update, snapIndexChange: update, resize: update, lock: update, unlock: update },
  });

  reducedMotion.addEventListener('change', () => {
    slider.params.speed = reducedMotion.matches ? 0 : 400;
  });
  return slider;
}
