// About's email link copies the address. It's written as name[at]domain[dot]tld in the
// page and only joined here, so the plain address isn't in the markup for scrapers.
// The bubble works like the pond page's copy-link one: "Click to copy." on hover or
// keyboard focus, then "Copied!". Where copying is blocked, the mail app opens instead.
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const IDLE = 'Click to copy.', DONE = 'Copied!';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll<HTMLAnchorElement>('[data-email-user]').forEach(link => {
  const address = `${link.dataset.emailUser}@${link.dataset.emailDomain}`;
  const tip = link.parentElement?.querySelector<HTMLElement>('[data-email-tip]');
  const tipText = tip?.querySelector<HTMLElement>('.bubble__text');
  const status = link.parentElement?.querySelector<HTMLElement>('[data-email-status]');
  let timer = 0, hovered = false;

  link.href = `mailto:${address}`;

  const say = (text: string) => {
    if (!tip || !tipText || tipText.textContent === text) return;
    const wasOpen = tip.hasAttribute('data-open');
    tipText.textContent = text;
    if (wasOpen && !reduced.matches) tipText.animate([{ transform: 'translate3d(0, 110%, 0)' }, { transform: 'none' }], { duration: 320, easing: EASE });
  };
  // Keeps the bubble on screen: it shifts sideways and its pointer stays on the link.
  const open = () => {
    if (!tip) return;
    tip.style.setProperty('--tip-shift', '0px');
    const box = link.getBoundingClientRect(), half = tip.offsetWidth / 2, centre = box.left + box.width / 2, edge = 8;
    const shift = Math.max(edge - (centre - half), Math.min(0, innerWidth - edge - (centre + half)));
    tip.style.setProperty('--tip-shift', `${shift.toFixed(1)}px`);
    tip.setAttribute('data-open', '');
  };
  const close = () => { tip?.removeAttribute('data-open'); };

  link.addEventListener('pointerenter', event => { if (event.pointerType !== 'mouse') return; hovered = true; open(); });
  link.addEventListener('pointerleave', () => { hovered = false; if (!link.matches(':focus-visible')) close(); });
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) open(); });
  link.addEventListener('blur', () => { if (!hovered) close(); });
  link.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });

  link.addEventListener('click', async event => {
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      location.href = link.href;
      return;
    }
    say(DONE);
    open(); // a tap has no hover, so the bubble confirms the copy there too
    if (status) status.textContent = 'Email address copied';
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (status) status.textContent = '';
      if (!hovered && !link.matches(':focus-visible')) close();
      window.setTimeout(() => say(IDLE), tip?.hasAttribute('data-open') ? 0 : 400);
    }, 1600);
  });
});

export {}; // a module, so its names stay its own
