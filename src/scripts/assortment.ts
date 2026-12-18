import type Swiper from 'swiper';
import { initSlideCarousel } from './slide-carousel';

export function initAssortment(section: HTMLElement, reducedMotion: MediaQueryList) {
  const tabs = Array.from(section.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')!)!);
  const sliders = new Map<HTMLElement, Swiper>();
  let activeIndex = 0;

  function select(index: number) {
    if (activeIndex === index) return;
    tabs[activeIndex].setAttribute('aria-selected', 'false');
    tabs[activeIndex].tabIndex = -1;
    panels[activeIndex].hidden = true;

    activeIndex = index;
    tabs[index].setAttribute('aria-selected', 'true');
    tabs[index].tabIndex = 0;

    const panel = panels[index];
    panel.hidden = false;
    const element = panel.querySelector<HTMLElement>('.product-carousel__slider');
    if (!element) return;

    const slider = sliders.get(element);
    if (slider) slider.update();
    else sliders.set(element, initSlideCarousel(element, panel.querySelector<HTMLElement>('.slider-nav')!, reducedMotion));
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      let nextIndex: number;
      switch (event.key) {
        case 'ArrowLeft': nextIndex = (index - 1 + tabs.length) % tabs.length; break;
        case 'ArrowRight': nextIndex = (index + 1) % tabs.length; break;
        case 'Home': nextIndex = 0; break;
        case 'End': nextIndex = tabs.length - 1; break;
        default: return;
      }

      event.preventDefault();
      select(nextIndex);
      tabs[nextIndex].focus();
    });
  });

  section.querySelectorAll<HTMLButtonElement>('[data-assortment-target]').forEach(button => {
    const index = tabs.findIndex(tab => tab.id === 'tab-' + button.dataset.assortmentTarget);
    button.addEventListener('click', () => {
      select(index);
      tabs[index].focus({ preventScroll: true });
      section.scrollIntoView();
    });
  });
}
