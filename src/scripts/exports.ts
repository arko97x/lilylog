// The pond page's exports: tabs between them, copy a snippet or the page's
// link, and record a video.
import { recordPond, recordingType, type Recording } from './record.ts';

// Tabs, following the ARIA tabs pattern: arrow keys, Home and End move and select.
document.querySelectorAll<HTMLElement>('[data-tabs]').forEach(list => {
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const select = (index: number, focus = false) => {
    tabs.forEach((tab, i) => {
      const chosen = i === index;
      tab.setAttribute('aria-selected', String(chosen));
      tab.tabIndex = chosen ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')!)?.classList.toggle('is-active', chosen);
    });
    place();
    if (focus) tabs[index]!.focus();
  };
  // The pill sits under the chosen tab; tabs size to their labels when space is tight.
  const place = () => {
    const tab = tabs.find(tab => tab.getAttribute('aria-selected') === 'true') ?? tabs[0]!;
    list.style.setProperty('--x', `${tab.offsetLeft}px`);
    list.style.setProperty('--w', `${tab.offsetWidth}px`);
  };
  new ResizeObserver(place).observe(list);
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
  list.addEventListener('keydown', event => {
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select((next + tabs.length) % tabs.length, true);
  });
});

// Swaps a button's label for a moment, keeping its width so nothing beside it moves.
const flash = (button: HTMLButtonElement, text: string) => {
  const label = button.dataset.label ?? button.textContent ?? '';
  button.dataset.label = label;
  button.style.minWidth = `${button.offsetWidth}px`;
  button.textContent = text;
  clearTimeout(Number(button.dataset.timer));
  button.dataset.timer = String(setTimeout(() => { button.textContent = label; button.style.minWidth = ''; }, 1600));
};

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(button => {
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy!);
    const text = source?.textContent?.trim() ?? '';
    try {
      await navigator.clipboard.writeText(text);
      flash(button, 'Copied');
    } catch {
      // Clipboard blocked: select the text so it can be copied by hand.
      if (source) getSelection()?.selectAllChildren(source);
      flash(button, 'Selected');
    }
  });
});

// The link button under the name copies the page's address. A bubble like a
// lily's week label says what it will copy, on hover or keyboard focus, then
// slides to "Copied". Screen readers hear it from a status line instead. Where
// copying is blocked, it opens the device's share sheet.
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const copyStatus = document.querySelector<HTMLElement>('[data-copy-status]');
document.querySelectorAll<HTMLButtonElement>('[data-copy-url]').forEach(button => {
  const url = button.dataset.copyUrl!;
  const tip = button.parentElement?.querySelector<HTMLElement>('[data-copy-tip]');
  const tipText = tip?.querySelector<HTMLElement>('.bubble__text');
  const idle = `Copy ${url.replace(/^https?:\/\//, '')}`;
  let timer = 0, hovered = false;

  const say = (text: string) => {
    if (!tip || !tipText || tipText.textContent === text) return;
    const wasOpen = tip.hasAttribute('data-open');
    tipText.textContent = text;
    if (wasOpen && !reduced.matches) tipText.animate([{ transform: 'translate3d(0, 110%, 0)' }, { transform: 'none' }], { duration: 320, easing: EASE });
  };
  // Keeps the bubble on screen: it shifts sideways and its pointer stays on the button.
  const open = () => {
    if (!tip) return;
    tip.style.setProperty('--tip-shift', '0px');
    const box = button.getBoundingClientRect(), half = tip.offsetWidth / 2, centre = box.left + box.width / 2, edge = 8;
    const shift = Math.max(edge - (centre - half), Math.min(0, innerWidth - edge - (centre + half)));
    tip.style.setProperty('--tip-shift', `${shift.toFixed(1)}px`);
    tip.setAttribute('data-open', '');
  };
  const close = () => { tip?.removeAttribute('data-open'); };

  if (tipText) tipText.textContent = idle;
  button.addEventListener('pointerenter', event => { if (event.pointerType !== 'mouse') return; hovered = true; open(); });
  button.addEventListener('pointerleave', () => { hovered = false; if (document.activeElement !== button || !button.matches(':focus-visible')) close(); });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) open(); });
  button.addEventListener('blur', () => { if (!hovered) close(); });
  button.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });

  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      if (navigator.canShare?.({ url })) navigator.share({ title: document.title, url }).catch(() => {});
      return;
    }
    button.classList.add('is-done');
    say('Copied');
    open(); // a tap has no hover, so the bubble confirms the copy there too
    if (copyStatus) copyStatus.textContent = 'Link copied';
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.classList.remove('is-done');
      if (copyStatus) copyStatus.textContent = '';
      if (!hovered && !button.matches(':focus-visible')) close();
      // Back to the address once the bubble has closed, or straight away if it's still showing.
      window.setTimeout(() => say(idle), tip?.hasAttribute('data-open') ? 0 : 400);
    }, 1600);
  });
});

const record = document.querySelector<HTMLButtonElement>('[data-record]');
const status = document.querySelector<HTMLElement>('[data-record-status]');
const progress = document.querySelector<HTMLElement>('[data-record-progress]');
const actions = document.querySelector<HTMLElement>('[data-record-actions]');
const data = document.querySelector<HTMLScriptElement>('[data-pond-data]');
if (record && status && progress && actions && data) {
  if (!recordingType()) {
    record.disabled = true;
    status.textContent = 'This browser can’t record video. Chrome, Edge, Firefox and Safari can.';
  }
  let download: HTMLAnchorElement | null = null;
  const show = (done: number) => {
    progress.style.setProperty('--done', done.toFixed(3));
    status.textContent = `Recording… ${Math.round(done * 100)}%`;
  };
  record.addEventListener('click', async () => {
    const recording = JSON.parse(data.textContent ?? '{}') as Recording;
    recording.caption = record.dataset.caption ?? recording.login;
    record.disabled = true;
    if (download) { URL.revokeObjectURL(download.href); download.remove(); download = null; }
    progress.hidden = false;
    show(0);
    try {
      const { blob, extension } = await recordPond(recording, show);
      download = document.createElement('a');
      download.href = URL.createObjectURL(blob);
      download.download = `${recording.login}-pond.${extension}`;
      download.textContent = `Download ${extension.toUpperCase()}`;
      download.className = 'button button--sm'; // as Button.astro renders size="sm"
      actions.prepend(download);
      status.textContent = `${extension.toUpperCase()}, ${(blob.size / 1_000_000).toFixed(1)} MB`;
      record.classList.add('button--quiet');
      download.focus();
    } catch {
      status.textContent = 'Recording failed. Try again, or try another browser.';
    } finally {
      progress.hidden = true;
      record.disabled = false;
      record.textContent = 'Record again';
    }
  });
}
