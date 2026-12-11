// The pond page's exports: copy the README snippet or the link, record a video.
import { recordPond, recordingType, type Recording } from './record.ts';

const flash = (button: HTMLButtonElement, text: string) => {
  const label = button.dataset.label ?? button.textContent ?? '';
  button.dataset.label = label;
  button.textContent = text;
  setTimeout(() => { button.textContent = label; }, 1600);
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

const record = document.querySelector<HTMLButtonElement>('[data-record]');
const status = document.querySelector<HTMLElement>('[data-record-status]');
const data = document.querySelector<HTMLScriptElement>('[data-pond-data]');
if (record && status && data) {
  if (!recordingType()) {
    record.disabled = true;
    status.textContent = 'This browser can’t record video. Chrome, Edge, Firefox and Safari can.';
  }
  record.addEventListener('click', async () => {
    const recording = JSON.parse(data.textContent ?? '{}') as Recording;
    recording.caption = record.dataset.caption ?? recording.login;
    record.disabled = true;
    status.textContent = 'Recording… 0%';
    try {
      const { blob, extension } = await recordPond(recording, done => { status.textContent = `Recording… ${Math.round(done * 100)}%`; });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${recording.login}-pond.${extension}`;
      link.textContent = `Download ${extension.toUpperCase()} (${(blob.size / 1_000_000).toFixed(1)} MB)`;
      link.className = 'button button--quiet';
      status.replaceChildren(link);
      link.focus();
    } catch {
      status.textContent = 'Recording failed. Try again, or try another browser.';
    } finally {
      record.disabled = false;
      record.textContent = 'Record again';
    }
  });
}
