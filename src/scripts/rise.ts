// Page entrance: what a page marks rises in one after another, a fade with a
// small lift. `data-rise` marks an element, `data-rise-children` each of its
// children. What's on screen rises on load; what's further down rises as it
// scrolls into view. Reduced motion shows everything at once. Pages start these
// hidden (site.css) only when scripts run, and show them anyway after 3s if this
// never does.
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const STEP = 70;
const MOST = 8; // later items in one batch share the last step, so none waits long

const items = [...document.querySelectorAll<HTMLElement>('[data-rise], [data-rise-children] > :not(script, style, template)')];
document.documentElement.classList.add('rise-ready');

const show = (el: HTMLElement) => el.classList.add('is-risen');
if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) items.forEach(show);
else {
  const observer = new IntersectionObserver(entries => {
    // Entries come in document order; each batch staggers from its first item.
    entries.filter(entry => entry.isIntersecting).forEach((entry, i) => {
      const el = entry.target as HTMLElement;
      observer.unobserve(el);
      show(el);
      el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: Math.min(i, MOST) * STEP, easing: EASE, fill: 'backwards' });
    });
  }, { rootMargin: '0px 0px -4% 0px' });
  items.forEach(el => observer.observe(el));
}
