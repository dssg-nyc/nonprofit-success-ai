import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Same behaviour as www.nyc-dssg.org: a block rises and fades in as it scrolls into view.
// Blocks already on screen are left alone, and nothing is hidden unless this code is running
// to show it again. Portal pages fill in after their data loads, so new blocks are watched too.
const TARGETS = 'main .bento-card, main section, main article';

export default function RevealOnScroll() {
  const { pathname } = useLocation();

  useEffect(() => {
    const main = document.querySelector('main');
    if (!main || !('IntersectionObserver' in window)) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const seen = new WeakSet<Element>();
    const hidden = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          target.classList.add('reveal-in');
          // Drop both classes afterwards so no transform is left on the block.
          window.setTimeout(() => target.classList.remove('reveal', 'reveal-in'), 600);
        }
      },
      { rootMargin: '0px 0px -40px 0px' },
    );

    const scan = () => {
      for (const element of main.querySelectorAll(TARGETS)) {
        if (seen.has(element)) continue;
        seen.add(element);
        if (element.getBoundingClientRect().top <= window.innerHeight) continue;
        element.classList.add('reveal');
        hidden.add(element);
        observer.observe(element);
      }
    };
    scan();
    const added = new MutationObserver(scan);
    added.observe(main, { childList: true, subtree: true });

    return () => {
      added.disconnect();
      observer.disconnect();
      hidden.forEach((element) => element.classList.remove('reveal', 'reveal-in'));
    };
  }, [pathname]);

  return null;
}
