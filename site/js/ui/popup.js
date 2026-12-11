// One accessible modal dialog used for every "click for the explanation" interaction. Uses the native <dialog> element: focus is trapped, Esc closes it,
// and focus returns to the control that opened it. Following a link inside the dialog (or any change of page) closes it first, so it never
// stays open over a page it no longer belongs to.
import { h } from './dom.js';

export function openPopup({ title, sub, children = [], opener = null }) {
  const dlg = h('dialog', { class: 'popup', 'aria-labelledby': 'popup-title' },
    h('button', { class: 'pop-close', type: 'button', 'aria-label': 'Close' }, '\u2715'),
    h('h3', { id: 'popup-title' }, title), sub ? h('p', { class: 'pop-sub' }, sub) : null, ...children);
  let leaving = false;                               // closing because the reader went to another page: do not pull focus back to the opener
  const close = () => { if (dlg.open) dlg.close(); };
  const onHash = () => { leaving = true; close(); };
  dlg.querySelector('.pop-close').addEventListener('click', close);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) { close(); return; }       // click on the backdrop
    const link = e.target.closest?.('a[href]');
    if (link) { leaving = true; close(); }           // the link still navigates; the dialog is gone before the new page appears
  });
  dlg.addEventListener('close', () => {
    window.removeEventListener('hashchange', onHash);
    dlg.remove();
    if (!leaving) (opener ?? document.activeElement)?.focus?.({ preventScroll: true });
  });
  window.addEventListener('hashchange', onHash);
  document.body.append(dlg);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  dlg.querySelector('.pop-close').focus();
  return dlg;
}
