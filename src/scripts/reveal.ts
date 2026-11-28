import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const EASE = 'power3.out';
const DURATION = 0.9;
const STAGGER = 0.12;

const OFFSETS: Record<string, gsap.TweenVars> = {
  up: { y: 40 },
  left: { x: -56 },
  right: { x: 56 },
  scale: { scale: 0.94 },
  fade: {},
};

function reveal(targets: gsap.TweenTarget, trigger: Element, dir: string, delay: number, stagger = 0) {
  gsap.fromTo(
    targets,
    { opacity: 0, ...(OFFSETS[dir] ?? OFFSETS.up) },
    {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      duration: DURATION,
      ease: EASE,
      delay,
      stagger,
      clearProps: 'transform',
      scrollTrigger: { trigger, start: 'top 88%', once: true },
    }
  );
}

export function initReveal() {
  const root = document.documentElement;
  window.clearTimeout((window as any).__revealFallback);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.remove('js-reveal');
    return;
  }

  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    reveal(el, el, el.dataset.reveal || 'up', Number(el.dataset.revealDelay) || 0);
  });

  document.querySelectorAll<HTMLElement>('[data-reveal-stagger]').forEach((parent) => {
    reveal(Array.from(parent.children), parent, parent.dataset.revealStagger || 'up', 0, STAGGER);
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());
}
