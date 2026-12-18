import Swiper from 'swiper';
import { A11y, Pagination } from 'swiper/modules';
import 'swiper/css/a11y';

export function initNewsGallery(gallery: HTMLElement, reducedMotion: MediaQueryList) {
  const viewport = gallery.querySelector<HTMLElement>('.news-gallery__slider')!;
  const dots = gallery.querySelector<HTMLElement>('.news-gallery__dots')!;
  const slider = new Swiper(viewport, {
    modules: [A11y, Pagination],
    slidesPerView: 'auto',
    watchOverflow: true,
    speed: reducedMotion.matches ? 0 : 400,
    pagination: {
      el: dots,
      clickable: true,
      hideOnClick: false,
      bulletClass: 'news-gallery__dot',
      bulletActiveClass: 'news-gallery__dot--active',
      lockClass: 'news-gallery__dots--locked',
      renderBullet: (index, className) =>
        `<button class="${className}" type="button" aria-label="Фото ${index + 1}"></button>`,
    },
    a11y: { slideLabelMessage: '{{index}} из {{slidesLength}}' },
  });

  reducedMotion.addEventListener('change', () => {
    slider.params.speed = reducedMotion.matches ? 0 : 400;
  });
}
