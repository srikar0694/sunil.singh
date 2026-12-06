import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './useSmoothScroll';

gsap.registerPlugin(ScrollTrigger);

const TRAVEL = 160; // px each speed unit moves across a full pass of the viewport

/**
 * Wires the declarative scroll effects inside `scopeRef`:
 *   data-speed="1.2"   element drifts faster (>1) or slower (<1) than the page
 *   data-inner         image inside a mask pans slower than its frame
 *   data-reveal        frame wipes open from the bottom when it enters
 *   data-rise          text block rises and fades in
 *   data-words         each word lights up as the paragraph is scrolled
 */
export const useParallax = (scopeRef, deps = []) => {
  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return undefined;
    const reduced = prefersReducedMotion();

    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.utils.toArray('[data-speed]', scope).forEach((el) => {
          const speed = parseFloat(el.dataset.speed) || 1;
          if (speed === 1) return;
          gsap.fromTo(el, { y: (speed - 1) * TRAVEL }, {
            y: -(speed - 1) * TRAVEL,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });

        gsap.utils.toArray('[data-inner]', scope).forEach((img) => {
          gsap.fromTo(img, { yPercent: -9, scale: 1.18 }, {
            yPercent: 9,
            scale: 1.18,
            ease: 'none',
            scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });
      }

      gsap.utils.toArray('[data-reveal]', scope).forEach((el) => {
        gsap.fromTo(el, { clipPath: reduced ? 'inset(0% 0 0 0)' : 'inset(100% 0 0 0)' }, {
          clipPath: 'inset(0% 0 0 0)',
          duration: 1.3,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        });
      });

      gsap.utils.toArray('[data-rise]', scope).forEach((el) => {
        gsap.from(el, {
          y: reduced ? 0 : 60,
          opacity: 0,
          duration: 1.1,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
      });

      gsap.utils.toArray('[data-words]', scope).forEach((el) => {
        gsap.fromTo(el.querySelectorAll('.w'), { opacity: 0.14 }, {
          opacity: 1,
          stagger: 0.08,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
        });
      });
    }, scope);

    const refresh = () => ScrollTrigger.refresh();
    const imgs = [...scope.querySelectorAll('img')].filter((i) => !i.complete);
    imgs.forEach((i) => i.addEventListener('load', refresh, { once: true }));

    return () => {
      imgs.forEach((i) => i.removeEventListener('load', refresh));
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};

/** Splits a sentence into word spans for data-words. */
export const Words = ({ text }) =>
  String(text).split(' ').map((w, i) => (
    <span className="w" key={i}>{w}{' '}</span>
  ));
