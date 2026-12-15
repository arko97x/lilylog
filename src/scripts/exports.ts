// The pond page's exports: tabs between them, copy a snippet or the page's
// link, and make a picture or video in the chosen size.
import { FORMATS, mediaSize } from '../render/formats.ts';
import { pondCaption, type PondView } from '../render/pond-html.ts';
import { pondPicture, recordPond, recordingType, type Recording } from './media.ts';
import { track } from './track.ts';
import { embedSnippet, readmeSnippet } from '../lib/snippets.ts';

/** What the pond page sends when it switches to another year's pond (components/Pond.astro). */
type Switch = { view: PondView; path: string };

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
  tabs.forEach((tab, i) => tab.addEventListener('click', () => { select(i); track('tab', { tab: tab.id.replace(/^tab-/, '') }); }));
  list.addEventListener('keydown', event => {
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = (next + tabs.length) % tabs.length;
    select(index, true);
    track('tab', { tab: tabs[index]!.id.replace(/^tab-/, '') });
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
  let url = button.dataset.copyUrl!;
  const tip = button.parentElement?.querySelector<HTMLElement>('[data-copy-tip]');
  const tipText = tip?.querySelector<HTMLElement>('.bubble__text');
  let idle = `Copy ${url.replace(/^https?:\/\//, '')}`;
  // Another year's pond has another address.
  document.addEventListener('pond-switch', event => {
    url = `${new URL(url).origin}/${(event as CustomEvent<Switch>).detail.path}`;
    button.dataset.copyUrl = url;
    idle = `Copy ${url.replace(/^https?:\/\//, '')}`;
    if (tipText && !button.classList.contains('is-done')) tipText.textContent = idle;
  });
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

// Media: a picture or a video, in a size, both drawn here from one layout, so a
// size's picture and video match. Without scripts, the button is a plain link
// to the server's picture.
const media = document.querySelector<HTMLElement>('[data-media]');
const data = document.querySelector<HTMLScriptElement>('[data-pond-data]');
if (media && data) {
  const go = media.querySelector<HTMLAnchorElement>('[data-media-go]')!;
  const note = media.querySelector<HTMLElement>('[data-media-note]')!;
  const status = media.querySelector<HTMLElement>('[data-media-status]')!;
  const progress = media.querySelector<HTMLElement>('[data-media-progress]')!;
  const fieldsets = [...media.querySelectorAll<HTMLFieldSetElement>('fieldset')];
  // Read when saving: another year's pond is named after its year.
  const file = () => media.dataset.file ?? media.dataset.login!;
  const canRecord = !!recordingType();
  let busy = false;

  // From here the link is a button: it draws or records, then saves.
  go.removeAttribute('href');
  go.removeAttribute('download');
  go.setAttribute('role', 'button');
  go.tabIndex = 0;

  const chosen = () => {
    const kind = media.querySelector<HTMLInputElement>('[name="media-kind"]:checked')?.value === 'video' ? 'video' : 'image';
    const id = media.querySelector<HTMLInputElement>('[name="media-format"]:checked')?.value;
    return { kind, format: FORMATS.find(format => format.id === id) ?? FORMATS[0]! };
  };
  // The original's height follows its pond's rows.
  const weeks = (JSON.parse(data.textContent ?? '{}') as Recording).weeks?.length ?? 53;
  const size = (format: typeof FORMATS[number]) => {
    const { width, height } = mediaSize(weeks, format);
    return `${width.toLocaleString('en')} × ${height.toLocaleString('en')}`;
  };
  // One label for a size's picture and video: the choice above says which it is.
  const videoType = recordingType()?.startsWith('video/mp4') ? 'MP4' : 'WebM';
  const label = (kind: string, format: typeof FORMATS[number]) => format.action ? `Download ${format.action}` : `Download ${kind === 'image' ? 'PNG' : videoType}`;

  // A size's picture and video are described the same way: what, how big, and what for.
  const update = () => {
    const { kind, format } = chosen();
    status.textContent = '';
    go.textContent = label(kind, format);
    const what = kind === 'image' ? 'A still picture' : 'A video';
    note.textContent = `${what}, ${size(format)}${format.use ? `, ${format.use}` : ''}.`;
    if (kind === 'image') {
      go.removeAttribute('aria-disabled');
    } else {
      if (canRecord) go.removeAttribute('aria-disabled');
      else { go.setAttribute('aria-disabled', 'true'); status.textContent = 'This browser can’t record video. Chrome, Edge, Firefox and Safari can.'; }
    }
  };
  fieldsets.forEach(set => set.addEventListener('change', update));
  update();

  const save = (blob: Blob, name: string) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };
  const lock = (locked: boolean) => { busy = locked; fieldsets.forEach(set => { set.disabled = locked; }); go.setAttribute('aria-disabled', String(locked)); };
  const show = (done: number) => {
    progress.style.setProperty('--done', done.toFixed(3));
    progress.setAttribute('aria-valuenow', String(Math.round(done * 100)));
  };

  const run = async () => {
    const { kind, format } = chosen();
    if (busy || go.getAttribute('aria-disabled') === 'true') return;
    const recording = JSON.parse(data.textContent ?? '{}') as Recording;
    recording.caption = media.dataset.caption ?? recording.login;
    track('media-download', { kind, format: format.id });
    const suffix = format.height ? `-${format.id}` : '';
    if (kind === 'image') {
      lock(true);
      status.textContent = '';
      try {
        save(await pondPicture(recording, format), `${file()}-pond${suffix}.png`);
      } catch {
        status.textContent = 'That didn’t work. Try again, or try another browser.';
        track('media-error', { kind, format: format.id });
      } finally { lock(false); }
      return;
    }
    // A video: the button holds "Recording…" while the bar fills, then the file saves itself.
    // The line under the description only ever speaks up when something fails.
    lock(true);
    go.style.minWidth = `${go.offsetWidth}px`; // so the shorter label doesn't move anything
    go.textContent = 'Recording…';
    status.textContent = '';
    progress.hidden = false;
    show(0);
    try {
      const { blob, extension } = await recordPond(recording, format, show);
      save(blob, `${file()}-pond${suffix}.${extension}`);
    } catch {
      status.textContent = 'Recording failed. Try again, or try another browser.';
      track('media-error', { kind, format: format.id });
    } finally {
      progress.hidden = true;
      go.style.minWidth = '';
      go.textContent = label(kind, format);
      lock(false);
    }
  };
  // A pond that catches up to newer counts (scripts/fresh.ts) re-signs what's made from it.
  document.addEventListener('pond-update', event => {
    const view = (event as CustomEvent<PondView>).detail;
    if (view?.login && view.countLabel) media.dataset.caption = pondCaption(view);
  });
  // Another year's pond: what's made from it is named after it.
  document.addEventListener('pond-switch', event => { media.dataset.file = (event as CustomEvent<Switch>).detail.path.replace('/', '-'); });
  go.addEventListener('click', event => { event.preventDefault(); run(); });
  // Without its href the link no longer answers Enter on its own; as a button it answers Space too.
  go.addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); run(); } });
}

// Another year's pond: the snippets and the GitHub link point at that year.
const exportsCard = document.querySelector<HTMLElement>('[data-exports]');
document.addEventListener('pond-switch', event => {
  const { view } = (event as CustomEvent<Switch>).detail;
  const origin = exportsCard?.dataset.origin;
  const readme = document.getElementById('readme'), embed = document.getElementById('embed');
  if (origin && readme) readme.textContent = readmeSnippet(origin, view.login, view.year);
  if (origin && embed) embed.textContent = embedSnippet(origin, view.login, view.year);
  const github = document.querySelector<HTMLAnchorElement>('[data-github]');
  if (github) github.href = `https://github.com/${view.login}${view.year ? `?tab=overview&from=${view.year}-01-01&to=${view.year}-12-31` : ''}`;
});
