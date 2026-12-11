// One accessible modal dialog used for every "click for the explanation" interaction. Uses the native <dialog> element: focus is trapped, Esc closes it,
// and focus returns to the control that opened it.
import { h } from './dom.js';

export function openPopup({ title, sub, children = [], opener = null }) {
  const dlg = h('dialog', { class: 'popup', 'aria-labelledby': 'popup-title' },
    h('button', { class: 'pop-close', type: 'button', 'aria-label': 'Close' }, '\u2715'),
    h('h3', { id: 'popup-title' }, title), sub ? h('p', { class: 'pop-sub' }, sub) : null, ...children);
  const close = () => { if (dlg.open) dlg.close(); };
  dlg.querySelector('.pop-close').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });  // click on the backdrop
  dlg.addEventListener('close', () => { dlg.remove(); (opener ?? document.activeElement)?.focus?.({ preventScroll: true }); });
  document.body.append(dlg);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  dlg.querySelector('.pop-close').focus();
  return dlg;
}
