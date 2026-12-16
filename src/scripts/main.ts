import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

const mouseInput = window.matchMedia('(hover: hover) and (pointer: fine)');
let lenis: Lenis | undefined;

function updateSmoothScroll() {
  if (mouseInput.matches && navigator.maxTouchPoints === 0) {
    lenis ??= new Lenis({ autoRaf: true, anchors: true });
    return;
  }

  lenis?.destroy();
  lenis = undefined;
}

mouseInput.addEventListener('change', updateSmoothScroll);
updateSmoothScroll();
