// Minimal DOM helpers. Everything is built with textContent/attributes - never innerHTML - so record text
// can never inject markup.
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') for (const [dk, dv] of Object.entries(v)) el.dataset[dk] = dv;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const clear = (el) => el.replaceChildren();

// SVG elements need the SVG namespace; attributes only (no style attribute: the CSP forbids inline styles).
const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs ?? {})) if (v !== false && v != null) el.setAttribute(k, String(v));
  for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
export const ul = (items, attrs) => h('ul', attrs, items.map((i) => h('li', null, i)));
export const section = (title, id, ...kids) => h('section', { 'aria-labelledby': id, class: 'panel' }, h('h2', { id }, title), ...kids);
export const para = (...kids) => h('p', null, ...kids);
export const fmtDate = (iso) => (iso ? iso.slice(0, 10) : 'not recorded');
export const fmtDateTime = (iso) => (iso ? iso.replace('T', ' ').replace(/(:\d\d)(\.\d+)?(Z|[+-]\d\d:\d\d)$/, ' UTC$3').replace(' UTCZ', ' UTC') : 'not recorded');

// Table with caption and proper header scoping (accessibility).
export function table(caption, headers, rows, attrs = {}) {
  return h('div', { class: 'table-wrap', tabindex: '0' },
    h('table', attrs,
      h('caption', null, caption),
      h('thead', null, h('tr', null, headers.map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', null, rows.map((r) => h('tr', null, r.map((c, i) => (i === 0 && attrs.rowHeader ? h('th', { scope: 'row' }, c) : h('td', null, c))))))));
}
