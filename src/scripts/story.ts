type Frame = {
  at: number;
  top: number;
  width: number;
  height: number;
  inset: number;
  skyOffset: number;
  end: number;
  radius: number;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const aboutStart = .95;
const photoRatio = 1366 / 768;

type Track = Exclude<keyof Frame, 'at'>;

// Общая скорость на стыке кадров. При смене направления она плавно
// падает до нуля, а на прямом участке движение продолжается без остановки.
function tangent(frames: Frame[], index: number, key: Track) {
  const prev = frames[index - 1];
  const current = frames[index];
  const next = frames[index + 1];
  if (!prev) return 0;
  const incoming = (current[key] - prev[key]) / (current.at - prev.at);
  if (!next) return key === 'top' ? Math.min(0, incoming) : 0;
  const outgoing = (next[key] - current[key]) / (next.at - current.at);
  return incoming * outgoing > 0 ? 2 * incoming * outgoing / (incoming + outgoing) : 0;
}

// Кубическая интерполяция Эрмита без выхода за границы соседних кадров.
function sample(frames: Frame[], p: number) {
  let index = 0;
  while (index < frames.length - 2 && frames[index + 1].at <= p) index++;
  const a = frames[index];
  const b = frames[index + 1];
  const span = b.at - a.at;
  const t = clamp((p - a.at) / span);
  return (key: Track) => {
    if (a[key] === b[key]) return a[key];
    const start = tangent(frames, index, key);
    const end = tangent(frames, index + 1, key);
    return a[key] + (b[key] - a[key]) * smoothstep(t)
      + span * t * (1 - t) * ((1 - t) * start - t * end);
  };
}

// Размеры фотографии и границы маски в координатах закреплённого экрана.
function getFrames(width: number, height: number, introWidth: number, rem: number, mobile: boolean, end: number): Frame[] {
  if (mobile) {
    const unit = Math.min((width - 3.2 * rem) / 328, height / 780);
    const windowFrame = (at: number, offset: number) => {
      const centre = height / 2 + offset * unit;
      return {
        at, top: centre - 192.52 * unit, width: 811.68 * unit, height: 456.35 * unit,
        inset: width / 2 - 164 * unit, skyOffset: 99.23 * unit,
        end: centre + 93.29 * unit, radius: 29.71 * unit,
      };
    };
    const expandedHeight = height * 491.52 / 780;
    const fullHeight = height * 529.92 / 780;
    return [
      windowFrame(0, .94),
      windowFrame(.45, 58.94),
      { at: aboutStart, top: height * 272.4 / 780, height: expandedHeight,
        width: Math.max(width, expandedHeight * photoRatio),
        inset: .6 * rem, skyOffset: 0, end: height * 763.92 / 780, radius: 2.4 * rem },
      { at: end, top: height * 289.65 / 780, height: fullHeight,
        width: Math.max(width, fullHeight * photoRatio),
        inset: 0, skyOffset: 0, end: height, radius: 0 },
    ];
  }

  // Кадры 01–04 привязаны к центру сетки, 05–07 занимают весь экран.
  const scale = Math.min(introWidth / 1366, height / 768);
  const windowFrame = (at: number, photoY: number, centreY: number, halfWidth: number, halfHeight: number): Frame => ({
    at, top: height / 2 + (photoY - 384) * scale, width: 1366 * scale, height: 768 * scale,
    inset: width / 2 - halfWidth * scale, skyOffset: (centreY - halfHeight - photoY) * scale,
    end: height / 2 + (centreY - 384 + halfHeight) * scale, radius: 50 * scale,
  });
  const photoHeight = Math.min(height, width * .7);
  const full = (at: number, y: number): Frame => ({
    at, top: Math.max(y * height / 768, height - photoHeight), height: photoHeight,
    width: Math.max(width, photoHeight * photoRatio), inset: 0, skyOffset: 0, end: height, radius: 0,
  });
  return [
    windowFrame(.15, 60, 384, 276, 157),
    windowFrame(.3875, 130, 454, 276, 157),
    // В кадре 04 расширяется только маска, башня остаётся на высоте кадра 03.
    windowFrame(.6125, 130, 435, 442, 251),
    full(1.125, 385),
    // На последние 36 пикселей подъёма в макете приходится столько же прокрутки.
    full(end - (125 - 89) / 768, 125),
    full(end, 89),
  ];
}

export function initStory(story: HTMLElement, header: HTMLElement, reduced: MediaQueryList) {
  const stage = story.querySelector<HTMLElement>('.story__stage')!;
  const intro = stage.querySelector<HTMLElement>('.intro')!;
  const about = story.querySelector<HTMLElement>('.about')!;
  const statistics = story.querySelector<HTMLElement>('.stats')!;
  let frames: Frame[];
  let width: number;
  let height: number;
  let rem: number;
  let distance: number;
  let release: number;
  let mobile: boolean;
  let scheduled = false;
  let previous = -1;

  function render() {
    scheduled = false;
    const position = window.scrollY - story.offsetTop;
    const staticMode = !story.classList.contains('story--animated');
    const p = staticMode ? 0 : Math.min(distance, Math.max(0, position)) / height;
    const inverse = staticMode ? position > 0 : p > .225;
    header.classList.toggle('site-header--inverse', inverse);
    header.classList.toggle('site-header--past', staticMode ? inverse : position > distance);
    if (staticMode) header.style.setProperty('--bar', position > 0 ? '1' : '0');
    if (mobile && !staticMode) {
      // Когда цифры проходят выше горизонта, возвращаем фотографии исходную яркость.
      const shade = smoothstep(clamp((release - position) / (.3 * height)));
      stage.style.setProperty('--shade', String(shade));
    }
    if (p === previous) return;
    previous = p;

    // Между ключевыми кадрами всё вычисляется от скролла, включая обратный ход.
    const progress = (from: number, to: number) => clamp((p - from) / (to - from));
    const value = sample(frames, p);
    const length = (name: string, px: number) => stage.style.setProperty(name, px / rem + 'rem');
    const opacity = (name: string, value: number) => stage.style.setProperty(name, String(value));

    const photoWidth = value('width');
    const inset = value('inset');
    length('--photo-top', value('top'));
    length('--photo-height', value('height'));
    length('--photo-width', photoWidth);
    length('--sky-offset', value('skyOffset'));
    length('--window-bottom', height - value('end'));
    length('--window-side', inset);
    length('--window-radius', value('radius'));
    length('--sky-side', inset + (photoWidth - width) / 2);
    if (staticMode) return;

    const fade = progress(0, .4);
    const enter = smoothstep(progress(aboutStart, mobile ? distance / height : 1.3));
    opacity('--intro', 1 - fade);
    length('--intro-shift', fade * (mobile ? -6 : 3) * rem);
    header.style.setProperty('--bar', String(progress(0, .2)));

    if (mobile) {
      opacity('--about', enter);
      about.inert = enter < .5;
      return;
    }

    // Пока сцена закреплена, цифры проходят ровно один пиксель
    // на пиксель прокрутки. После этого их движение продолжает сама страница.
    const remaining = Math.max(0, distance - position);
    const leave = smoothstep(clamp((.29 - remaining / height) / .16));
    const statsTravel = .17 * height;
    const stats = clamp(1 - remaining / statsTravel);
    opacity('--about', enter * (1 - leave));
    opacity('--stats', stats);
    length('--about-shift', (1 - enter) * 4 * rem);
    length('--stats-shift', Math.min(remaining, statsTravel));

    about.inert = enter < .5 || leave > .5;
    statistics.inert = stats === 0;
  }

  function measure() {
    const style = getComputedStyle(document.documentElement);
    rem = parseFloat(style.fontSize);
    mobile = style.getPropertyValue('--mobile').trim() === '1';
    const minHeight = parseFloat(getComputedStyle(story).getPropertyValue('--min-height')) * rem;
    const animated = !reduced.matches && window.innerHeight >= minHeight;
    story.classList.toggle('story--animated', animated);
    if (!animated || mobile) statistics.inert = false;
    if (!animated) {
      stage.removeAttribute('style');
      about.inert = false;
    }
    width = stage.clientWidth;
    height = intro.getBoundingClientRect().height;
    // На мобильном раскрытие заканчивается там, где начинается обычный поток текста.
    release = Math.max(1, story.getBoundingClientRect().height - height);
    distance = animated && mobile ? about.offsetTop : release;
    frames = getFrames(width, height, intro.clientWidth, rem, mobile, distance / height);
    previous = -1;
    render();
  }

  const observer = new ResizeObserver(measure);
  observer.observe(stage);
  observer.observe(intro);
  window.addEventListener('resize', measure);
  reduced.addEventListener('change', measure);
  window.addEventListener('scroll', () => {
    if (!scheduled) requestAnimationFrame(render);
    scheduled = true;
  }, { passive: true });
  measure();
}
