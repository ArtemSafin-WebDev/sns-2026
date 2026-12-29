import type Swiper from 'swiper';
import { initSlideCarousel } from './slide-carousel';

export function initSponsorship(section: HTMLElement, reducedMotion: MediaQueryList) {
  const nav = section.querySelector<HTMLElement>('.charity-nav')!;
  const list = nav.querySelector<HTMLElement>('[role="tablist"]')!;
  const tabs = Array.from(list.querySelectorAll<HTMLAnchorElement>('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')!)!);
  const urls = tabs.map(tab => new URL(tab.href));
  const defaultIndex = Math.max(0, tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true'));
  const sliders = new WeakMap<HTMLElement, Swiper>();
  let activeIndex = -1;

  function revealActiveTab() {
    const tab = tabs[activeIndex].getBoundingClientRect();
    const viewport = nav.getBoundingClientRect();
    if (tab.left < viewport.left) nav.scrollLeft += tab.left - viewport.left;
    else if (tab.right > viewport.right) nav.scrollLeft += tab.right - viewport.right;
  }

  function show(index: number) {
    if (index === activeIndex) return;
    const focused = document.activeElement;
    const restoreFocus = tabs[activeIndex] === focused || panels[activeIndex]?.contains(focused);

    activeIndex = index;
    tabs.forEach((tab, position) => {
      const active = position === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[position].hidden = !active;
    });

    panels[index].querySelectorAll<HTMLElement>('.charity-carousel').forEach(carousel => {
      const element = carousel.querySelector<HTMLElement>('.charity-carousel__slider')!;
      const controls = carousel.querySelector<HTMLElement>('.slider-nav')!;
      const slidesPerView = carousel.classList.contains('charity-carousel--paintings') ? 'auto' : 1;
      const slider = sliders.get(element);
      if (slider) slider.update();
      else sliders.set(element, initSlideCarousel(element, controls, reducedMotion, slidesPerView));
    });

    if (restoreFocus) tabs[index].focus({ preventScroll: true });
    revealActiveTab();
  }

  function projectUrl(index: number) {
    const url = new URL(urls[index]);
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (key !== 'project' && !urls[index].searchParams.has(key)) url.searchParams.append(key, value);
    }
    return url;
  }

  function select(index: number) {
    const url = projectUrl(index);
    if (url.href !== location.href) history.pushState(history.state, '', url);
    show(index);
  }

  function syncFromLocation() {
    const normalizePath = (path: string) => path.replace(/(?:\/index\.html)?\/?$/, '/');
    const index = urls.findIndex(url => normalizePath(url.pathname) === normalizePath(location.pathname));
    if (index !== -1) {
      show(index);
      return;
    }

    const project = new URLSearchParams(location.search).get('project');
    const legacyIndex = tabs.findIndex(tab => tab.dataset.project === project);
    if (legacyIndex !== -1) {
      const url = projectUrl(legacyIndex);
      url.hash = location.hash;
      history.replaceState(history.state, '', url);
    }
    show(legacyIndex === -1 ? defaultIndex : legacyIndex);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      select(index);
    });
    tab.addEventListener('keydown', event => {
      const horizontal = list.getAttribute('aria-orientation') === 'horizontal';
      let nextIndex: number;
      switch (event.key) {
        case horizontal ? 'ArrowLeft' : 'ArrowUp':
          nextIndex = (index - 1 + tabs.length) % tabs.length;
          break;
        case horizontal ? 'ArrowRight' : 'ArrowDown':
          nextIndex = (index + 1) % tabs.length;
          break;
        case 'Home': nextIndex = 0; break;
        case 'End': nextIndex = tabs.length - 1; break;
        case ' ': nextIndex = index; break;
        default: return;
      }

      event.preventDefault();
      select(nextIndex);
      tabs[nextIndex].focus({ preventScroll: true });
    });
  });

  window.addEventListener('popstate', syncFromLocation);
  syncFromLocation();

  new ResizeObserver(() => {
    const horizontal = getComputedStyle(list).display === 'flex';
    list.setAttribute('aria-orientation', horizontal ? 'horizontal' : 'vertical');
    revealActiveTab();
  }).observe(nav);
}
