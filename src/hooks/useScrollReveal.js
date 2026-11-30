import { useEffect } from 'react';

/**
 * Kích hoạt hiệu ứng xuất hiện mượt (.wf-reveal -> .is-visible) khi phần tử cuộn vào viewport.
 */
export function useScrollReveal(deps = []) {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll('.wf-reveal:not(.is-visible)'));
    if (!elements.length) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    elements.forEach((el, idx) => {
      if (!el.style.transitionDelay) {
        el.style.transitionDelay = `${Math.min((idx % 6) * 45, 225)}ms`;
      }
      observer.observe(el);
    });

    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

