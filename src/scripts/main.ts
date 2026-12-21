import '@fontsource-variable/onest';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import Swiper from 'swiper';
import { Autoplay, EffectFade } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-fade';
import { initStory } from './story';
import { initAbout } from './about';
import { initAssortment } from './assortment';
import { initHeader } from './header';
import { initNewsGallery } from './news-gallery';
import { initSlideCarousel } from './slide-carousel';
import { ModalController } from './modal';
import { initClientForm } from './client-form';
import { initFormFields } from './form-fields';
import geographyVideoUrl from '../assets/videos/geography.mp4';
import geographyFullVideoUrl from '../assets/videos/geography-full.mp4';
import historyVideoUrl from '../assets/videos/history.mp4';
import sponsorshipVideoUrl from '../assets/videos/sponsorship.mp4';

// Текстовые поля могут совпадать с :focus-visible даже после клика.
document.addEventListener('pointerdown', () => {
  document.documentElement.setAttribute('data-pointer-focus', '');
});

document.addEventListener('keydown', event => {
  const isTextField = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  if (event.key === 'Tab' || !isTextField) {
    document.documentElement.removeAttribute('data-pointer-focus');
  }
});

const mouseInput = window.matchMedia('(hover: hover) and (pointer: fine)');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
let lenis: Lenis | undefined;

function updateSmoothScroll() {
  if (mouseInput.matches && navigator.maxTouchPoints === 0 && !reduced.matches) {
    lenis ??= new Lenis({
      autoRaf: true,
      anchors: true,
      prevent: element => element.matches('.site-header--open'),
    });
    return;
  }

  lenis?.destroy();
  lenis = undefined;
}

mouseInput.addEventListener('change', updateSmoothScroll);
reduced.addEventListener('change', updateSmoothScroll);
updateSmoothScroll();

const header = document.querySelector<HTMLElement>('.site-header')!;
const story = document.querySelector<HTMLElement>('.story');
initHeader(header);
initFormFields();
const clientForm = document.querySelector<HTMLFormElement>('.client-form');
if (clientForm) initClientForm(clientForm);
new ModalController();
const companyNav = document.querySelector<HTMLElement>('.company-nav');
if (companyNav) initAbout(companyNav, reduced);
if (story) initStory(story, header, reduced);

const careerVideo = document.querySelector<HTMLVideoElement>('.career__team');
if (careerVideo) {
  const visibilityThreshold = .25;
  let visible = false;

  const updatePlayback = () => {
    if (!visible || reduced.matches) {
      careerVideo.pause();
    } else if (!careerVideo.ended && careerVideo.paused && careerVideo.readyState >= careerVideo.HAVE_ENOUGH_DATA) {
      void careerVideo.play().catch(() => {
        // Если браузер блокирует автовоспроизведение, виден постер.
      });
    }
  };

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= visibilityThreshold;
    updatePlayback();
  }, { threshold: visibilityThreshold });
  observer.observe(careerVideo);
  careerVideo.addEventListener('canplaythrough', updatePlayback);
  reduced.addEventListener('change', updatePlayback);
}

const assortment = document.querySelector<HTMLElement>('.assortment');
if (assortment) initAssortment(assortment, reduced);

document.querySelectorAll<HTMLElement>('.news-gallery').forEach(gallery => initNewsGallery(gallery, reduced));
document.querySelectorAll<HTMLElement>('.benefits-gallery').forEach(gallery => {
  const element = gallery.querySelector<HTMLElement>('.benefits-gallery__slider')!;
  const controls = gallery.querySelector<HTMLElement>('.slider-nav')!;
  initSlideCarousel(element, controls, reduced);
});
document.querySelectorAll<HTMLElement>('.charity-carousel').forEach(carousel => {
  const element = carousel.querySelector<HTMLElement>('.charity-carousel__slider')!;
  const controls = carousel.querySelector<HTMLElement>('.slider-nav')!;
  const slidesPerView = carousel.classList.contains('charity-carousel--paintings') ? 'auto' : 1;
  initSlideCarousel(element, controls, reduced, slidesPerView);
});

const fixedActions = document.querySelector<HTMLElement>('.actions--fixed');
const footerActions = document.querySelector<HTMLElement>('.footer__actions');
if (fixedActions && footerActions) {
  new IntersectionObserver(([entry]) => {
    fixedActions.inert = entry.isIntersecting;
  }).observe(footerActions);
}

const sectionVideos = {
  '.geography__map video': geographyFullVideoUrl,
  '.direction--geography video': geographyVideoUrl,
  '.direction--history video': historyVideoUrl,
  '.direction--sponsorship video': sponsorshipVideoUrl,
};
for (const [selector, url] of Object.entries(sectionVideos)) {
  const video = document.querySelector<HTMLVideoElement>(selector);
  if (!video) continue;

  let visible = false;
  const updatePlayback = () => {
    if (reduced.matches && video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    } else if (reduced.matches || !visible) {
      video.pause();
    } else {
      if (!video.hasAttribute('src')) video.src = url;
      void video.play().catch(() => {
        // Если браузер блокирует автовоспроизведение, виден постер.
      });
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(video);
  reduced.addEventListener('change', updatePlayback);
}

async function initBrandSlider(brands: HTMLElement) {
  const logos = Array.from(brands.querySelectorAll<HTMLImageElement>('.brands__logo'));
  await Promise.all(logos.map(logo => {
    logo.loading = 'eager';
    return logo.decode().catch(() => logo.remove());
  }));
  if (brands.querySelectorAll('.brands__logo').length < 2) return;

  const slider = new Swiper(brands, {
    modules: [Autoplay, EffectFade],
    effect: 'fade',
    fadeEffect: { crossFade: true },
    loop: true,
    speed: 600,
    allowTouchMove: false,
    autoplay: { enabled: false, delay: 3200 },
  });
  let visible = false;
  function updateAutoplay() {
    if (visible && !reduced.matches) slider.autoplay.start();
    else slider.autoplay.stop();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateAutoplay();
  }).observe(brands);
  reduced.addEventListener('change', updateAutoplay);
}

const brands = document.querySelector<HTMLElement>('.brands');
if (brands) {
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    void initBrandSlider(brands);
  }).observe(brands);
}

// До подключения сервиса подписки пользователь сам подтверждает отправку в почтовом клиенте.
document.querySelectorAll<HTMLFormElement>('[data-vacancy-subscription]').forEach(form => {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const email = form.querySelector('input')!.value;
    const body = encodeURIComponent('Прошу подписать меня на рассылку вакансий по адресу ' + email);
    form.querySelector('[role="status"]')!.textContent = 'Чтобы запросить подписку, отправьте письмо в почтовом приложении на feedback@sns.ru.';
    window.location.href = 'mailto:feedback@sns.ru?subject=Вакансии&body=' + body;
  });
});
