import { t } from '../i18n';
import { h } from './dom';

export interface Methodology {
  readonly el: HTMLElement;
  open(): void;
  close(): void;
  readonly isOpen: boolean;
  relabel(): void;
}

/** Section id and the number of paragraphs (`p1`..`pN`) it has in the dictionaries. */
const SECTIONS: ReadonlyArray<readonly [id: string, paragraphs: number]> = [
  ['scope', 3],
  ['blast', 3],
  ['casualties', 4],
  ['fallout', 3],
  ['global', 4],
  ['limits', 6],
  ['decision', 5],
  ['omitted', 1],
];

const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

/** `onOpen` / `onClose` run once per open/close (e.g. to hold and release playback). */
export function createMethodology(opts: { onOpen?(): void; onClose?(): void } = {}): Methodology {
  const title = h('h2', 'md-title');
  const closeBtn = h('button', 'md-close', { type: 'button' });
  const body = h('div', 'md-body');
  const box = h('div', 'md-box', { role: 'dialog', 'aria-modal': 'true' }, [
    h('div', 'md-head', {}, [title, closeBtn]),
    body,
  ]);
  const el = h('div', 'methodology', {}, [box]);
  el.hidden = true;
  let open = false;

  const close = (): void => {
    if (!open) return;
    open = false;
    el.hidden = true;
    opts.onClose?.();
  };
  closeBtn.addEventListener('click', close);
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  function relabel(): void {
    title.textContent = t('methodology.title');
    closeBtn.textContent = t('methodology.close');
    body.replaceChildren(h('p', 'md-intro', {}, [t('methodology.intro')]));
    for (const [id, n] of SECTIONS) {
      const sec = h('section', 'md-sec', {}, [h('h3', 'md-h', {}, [t(`methodology.${id}.h`)])]);
      for (let i = 1; i <= n; i++) sec.append(h('p', 'md-p', {}, [t(`methodology.${id}.p${i}`)]));
      body.append(sec);
    }
    const list = h('ul', 'md-sources');
    for (let i = 1; i <= 5; i++) list.append(h('li', '', {}, [t(`methodology.sources.s${i}`)]));
    const link = h('a', 'md-link', { href: LICENCE_URL, target: '_blank', rel: 'noopener noreferrer' }, [t('methodology.sources.licence')]);
    body.append(
      h('section', 'md-sec', {}, [
        h('h3', 'md-h', {}, [t('methodology.sources.h')]),
        list,
        h('p', 'md-p', {}, [link]),
        h('p', 'md-p md-note', {}, [t('methodology.sources.note')]),
      ]),
    );
  }
  relabel();

  return {
    el,
    open() {
      if (open) return;
      open = true;
      el.hidden = false;
      relabel();
      body.scrollTop = 0;
      closeBtn.focus();
      opts.onOpen?.();
    },
    close,
    get isOpen() {
      return open;
    },
    relabel,
  };
}
