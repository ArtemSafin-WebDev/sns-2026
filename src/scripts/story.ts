type Frame = {
  at: number;
  top: number;
  height: number;
  inset: number;
  start: number;
  end: number;
  radius: number;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const desktopReveal = .46;

// Размеры фотографии и границы маски в координатах закреплённого экрана.
function getFrames(width: number, height: number, introWidth: number, rem: number, mobile: boolean): Frame[] {
  if (mobile) {
    const unit = Math.min((width - 3.2 * rem) / 328, height / 780);
    const windowFrame = (at: number, offset: number) => {
      const centre = height / 2 + offset * unit;
      return {
        at, top: centre - 192.52 * unit, height: 456.35 * unit,
        inset: width / 2 - 164 * unit, start: centre - 93.29 * unit,
        end: centre + 93.29 * unit, radius: 29.71 * unit,
      };
    };
    return [
      windowFrame(0, .94),
      windowFrame(.18, 58.94),
      { at: .38, top: height * .35, height: height * .63, inset: .6 * rem,
        start: height * .35, end: height * .98, radius: 2.4 * rem },
      { at: .5, top: height * .371, height: height * .68, inset: 0,
        start: height * .371, end: height, radius: 0 },
    ];
  }

  // Стартовое окно привязано к сетке, раскрытая маска занимает всю ширину сцены.
  const scale = Math.min(introWidth / 1366, height / 768);
  const windowFrame = (at: number, offset: number, halfWidth: number, halfHeight: number) => {
    const centre = height / 2 + offset * scale;
    return {
      at, top: centre - 324 * scale, height: 768 * scale,
      inset: width / 2 - halfWidth * scale, start: centre - halfHeight * scale,
      end: centre + halfHeight * scale, radius: 50 * scale,
    };
  };
  const full = (at: number, y: number): Frame => {
    const photoHeight = Math.min(height, width * .7);
    const top = Math.max(y * height / 768, height - photoHeight);
    return { at, top, height: photoHeight, inset: 0, start: top, end: height, radius: 0 };
  };
  return [
    windowFrame(0, 0, 276, 157),
    windowFrame(.08, 0, 276, 157),
    windowFrame(.18, 70, 276, 157),
    windowFrame(.33, 51, 442, 251),
    full(desktopReveal, 385),
    full(.49, 385),
    full(.65, 125),
    full(.76, 125),
    full(.93, 89),
  ];
}

export function initStory(story: HTMLElement, header: HTMLElement, reduced: MediaQueryList) {
  const stage = story.querySelector<HTMLElement>('.story__stage')!;
  const intro = stage.querySelector<HTMLElement>('.intro')!;
  const actions = story.querySelector<HTMLElement>('.story__actions')!;
  const about = story.querySelector<HTMLElement>('.about')!;
  const brands = story.querySelector<HTMLElement>('.about__brands')!;
  let frames: Frame[];
  let width: number;
  let height: number;
  let rem: number;
  let distance: number;
  let mobile: boolean;
  let listTravel = 0;
  let scheduled = false;
  let previous = -1;

  function render() {
    scheduled = false;
    const position = window.scrollY - story.offsetTop;
    const staticMode = !story.classList.contains('story--animated');
    const p = staticMode ? 0 : clamp(position / distance);
    const inverse = staticMode ? position > 0 : p > .09;
    header.classList.toggle('site-header--inverse', inverse);
    header.classList.toggle('site-header--past', staticMode ? inverse : position > distance);
    if (staticMode) header.style.setProperty('--bar', position > 0 ? '1' : '0');
    if (p === previous) return;
    previous = p;

    // Между ключевыми кадрами всё вычисляется от скролла, включая обратный ход.
    const progress = (from: number, to: number) => clamp((p - from) / (to - from));
    let index = 0;
    while (index + 1 < frames.length && frames[index + 1].at <= p) index++;
    const a = frames[index];
    const b = frames[index + 1] ?? a;
    const t = a === b ? 0 : progress(a.at, b.at);
    const value = (key: keyof Frame) => mix(a[key], b[key], t);
    const length = (name: string, px: number) => stage.style.setProperty(name, px / rem + 'rem');
    const opacity = (name: string, value: number) => stage.style.setProperty(name, String(value));

    length('--photo-top', value('top'));
    length('--photo-height', value('height'));
    length('--window-top', value('start'));
    length('--window-bottom', height - value('end'));
    length('--window-side', value('inset'));
    length('--window-radius', value('radius'));
    const photoWidth = Math.max(width - value('inset') * 2, value('height') * 1366 / 768);
    length('--photo-width', photoWidth);
    length('--sky-side', value('inset') + (photoWidth - width) / 2);
    if (staticMode) return;

    const fade = progress(0, .16);
    const enter = mobile ? progress(.38, .52) : progress(desktopReveal, .52);
    const leave = progress(.76, .86);
    const stats = progress(.84, .93);
    opacity('--intro', 1 - fade);
    opacity('--about', enter * (1 - leave));
    opacity('--stats', stats);
    length('--intro-shift', fade * (mobile ? -6 : 3) * rem);
    length('--about-shift', (1 - enter - leave) * 4 * rem);
    length('--stats-shift', (1 - stats) * 5 * rem);
    length('--brands-shift', -listTravel * progress(.54, .71));

    actions.inert = !mobile && fade > .6;
    about.inert = enter < .5 || leave > .5;
    header.style.setProperty('--bar', String(progress(0, .08)));
  }

  function measure() {
    const style = getComputedStyle(document.documentElement);
    rem = parseFloat(style.fontSize);
    mobile = style.getPropertyValue('--mobile').trim() === '1';
    const minHeight = parseFloat(getComputedStyle(story).getPropertyValue('--min-height')) * rem;
    const animated = !reduced.matches && window.innerHeight >= minHeight;
    story.classList.toggle('story--animated', animated);
    if (!animated) {
      stage.removeAttribute('style');
      actions.inert = about.inert = false;
    }
    width = stage.clientWidth;
    height = animated ? stage.clientHeight : intro.clientHeight;
    distance = Math.max(1, story.offsetHeight - height);
    frames = getFrames(width, height, intro.clientWidth, rem, mobile);
    listTravel = mobile ? Math.max(0, about.offsetTop + brands.offsetTop + brands.offsetHeight + 8.4 * rem - height) : 0;
    previous = -1;
    render();
  }

  const observer = new ResizeObserver(measure);
  observer.observe(stage);
  observer.observe(brands);
  window.addEventListener('resize', measure);
  reduced.addEventListener('change', measure);
  window.addEventListener('scroll', () => {
    if (!scheduled) requestAnimationFrame(render);
    scheduled = true;
  }, { passive: true });
  measure();
}
