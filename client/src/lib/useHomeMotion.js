import { useEffect } from 'react';

// What rises into view, and in what order within each group.
const REVEAL = '.land-features section > div:not(.shot), .land-features .shot, .land-how h2, .land-how li, .land-questions h2, .land-questions details, .land-end > *, .land-foot';

// Smooth wheel scrolling and on-scroll entrances, for the home page only.
// Everything is visible without this, so the prerendered page never depends on it.
export function useHomeMotion() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let lenis;
    let gone = false;
    import('lenis').then(({ default: Lenis }) => {
      if (!gone) lenis = new Lenis({ autoRaf: true, lerp: 0.1, anchors: { offset: -84 } });
    });

    // Only what is still below the screen is hidden, so nothing already seen blinks.
    const waiting = [...document.querySelectorAll(REVEAL)].filter((item) => item.getBoundingClientRect().top > window.innerHeight * 0.92);
    const observer = new IntersectionObserver((entries) => {
      let order = 0;
      for (const { isIntersecting, target, boundingClientRect } of entries) {
        if (!isIntersecting && boundingClientRect.top > 0) continue;
        target.style.transitionDelay = `${Math.min(order++, 4) * 90}ms`;
        target.classList.add('seen');
        observer.unobserve(target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const item of waiting) {
      item.classList.add('reveal');
      observer.observe(item);
    }

    return () => {
      gone = true;
      lenis?.destroy();
      observer.disconnect();
      for (const item of waiting) item.classList.remove('reveal', 'seen');
    };
  }, []);
}
