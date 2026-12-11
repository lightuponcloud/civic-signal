// Small shared presentational helpers.
import { h } from './dom.js';

export function chip(text, tone = 'neutral', glyph = '\u25CF') {
  return h('span', { class: `chip chip-${tone}` }, h('span', { 'aria-hidden': 'true' }, glyph + ' '), text);
}

export function stateBox(kind, message, detail) {
  return h('div', { class: `state state-${kind}`, role: kind === 'error' ? 'alert' : 'status' }, h('strong', null, message), detail ? h('p', null, detail) : null);
}