import Swiper from 'swiper';
import { Navigation } from 'swiper/modules';

function initSectionLinks(nav: HTMLElement) {
  const links = Array.from(nav.querySelectorAll('a'));
  const sections = links.map(link => document.querySelector(link.hash)!);
  const header = document.querySelector('.site-header')!;
  let current = -1;

  function update() {
    header.classList.toggle('site-header--scrolled', window.scrollY > 0);
    const edge = nav.getBoundingClientRect().bottom + nav.offsetHeight;
    let index = sections.length - 1;
    while (index > 0 && sections[index].getBoundingClientRect().top > edge) index--;
    if (current === index) return;

    links[current]?.removeAttribute('aria-current');
    current = index;
    const active = links[current];
    active.setAttribute('aria-current', 'location');
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function createSlider(element: HTMLElement, controls: HTMLElement, reduced: MediaQueryList, group = 1) {
  const counter = controls.querySelector('.slider-nav__counter')!;
  const gallery = element.classList.contains('office-gallery');
  const year = element.closest('.era__media')?.querySelector('.era__year');
  const format = (value: number) => String(value).padStart(2, '0');

  function update(slider: Swiper) {
    const total = slider.snapGrid.length;
    const index = slider.snapIndex;
    counter.textContent = format(index + 1) + ' / ' + format(total);
    controls.style.setProperty('--progress', String(index / Math.max(1, total - 1)));
    if (year) year.textContent = slider.slides[index].dataset.year!;
  }

  const swiper = new Swiper(element, {
    modules: [Navigation],
    slidesPerView: gallery ? 1 : 'auto',
    slidesPerGroup: group,
    speed: reduced.matches ? 0 : 400,
    nested: gallery,
    noSwipingSelector: gallery ? '.slider-nav' : '.office-gallery',
    navigation: {
      prevEl: controls.querySelector<HTMLButtonElement>('.slider-nav__prev'),
      nextEl: controls.querySelector<HTMLButtonElement>('.slider-nav__next'),
    },
    on: { init: update, snapIndexChange: update, resize: update },
  });
  reduced.addEventListener('change', () => {
    swiper.params.speed = reduced.matches ? 0 : 400;
  });
  return swiper;
}

export function initAbout(nav: HTMLElement, reduced: MediaQueryList) {
  initSectionLinks(nav);

  const gallery = document.querySelector<HTMLElement>('.office-gallery')!;
  createSlider(gallery, gallery.querySelector('.slider-nav')!, reduced);

  const history = document.querySelector<HTMLElement>('.history__slider')!;
  const timeline = createSlider(history, history.parentElement!.querySelector(':scope > .slider-nav')!, reduced);
  history.querySelectorAll('.history__marker').forEach((marker, index) => {
    marker.addEventListener('click', () => timeline.slideTo(index));
  });

  const projects = document.querySelector<HTMLElement>('.sponsorship__slider')!;
  const groupSize = () => getComputedStyle(document.documentElement).getPropertyValue('--mobile').trim() === '1' ? 1 : 3;
  const slider = createSlider(projects, projects.parentElement!.querySelector('.slider-nav')!, reduced, groupSize());
  slider.on('beforeResize', () => {
    slider.params.slidesPerGroup = groupSize();
  });
}
