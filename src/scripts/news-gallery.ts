import Swiper from 'swiper';
import { A11y, Pagination } from 'swiper/modules';
import 'swiper/css/a11y';

export function initNewsGallery(gallery: HTMLElement, reducedMotion: MediaQueryList) {
  const viewport = gallery.querySelector<HTMLElement>('.news-gallery__slider')!;
  const dots = gallery.querySelector<HTMLElement>('.news-gallery__dots')!;
  const dot = gallery.querySelector<HTMLTemplateElement>('[data-gallery-dot]')!.content.querySelector('button')!;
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
      renderBullet: (index, className) => {
        const button = dot.cloneNode(true) as HTMLButtonElement;
        button.classList.add(className);
        const label = button.getAttribute('aria-label');
        if (label) button.setAttribute('aria-label', label.replace('{index}', String(index + 1)));
        return button.outerHTML;
      },
    },
    a11y: { slideLabelMessage: gallery.dataset.slideLabel },
  });

  reducedMotion.addEventListener('change', () => {
    slider.params.speed = reducedMotion.matches ? 0 : 400;
  });
}
