// The phone header's menu: one button opens the page links below it. Escape, a
// tap outside or following a link closes it; Escape returns focus to the button.
// On wider screens the button is hidden and the links sit in the header.
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const menu = toggle && document.getElementById(toggle.getAttribute('aria-controls') ?? '');
if (toggle && menu) {
  const set = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    set(open);
    if (open) menu.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    set(false);
    toggle.focus();
  });
  document.addEventListener('pointerdown', event => {
    const target = event.target as Node;
    if (toggle.getAttribute('aria-expanded') === 'true' && !menu.contains(target) && !toggle.contains(target)) set(false);
  });
  // Tabbing past the last link closes it, as does following one.
  menu.addEventListener('focusout', event => {
    const next = event.relatedTarget as Node | null;
    if (next && !menu.contains(next) && next !== toggle) set(false);
  });
  menu.addEventListener('click', event => { if ((event.target as Element).closest('a')) set(false); });
  // Grown past phone width with the menu open: the links are back in the header.
  matchMedia('(max-width: 640px)').addEventListener('change', event => { if (!event.matches) set(false); });
}
export {};
