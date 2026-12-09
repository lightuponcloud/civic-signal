import { reviewedData } from '../data/reviewed/index.js';

export const clone = (x) => JSON.parse(JSON.stringify(x));
export const reviewed = () => clone(reviewedData);
export const find = (list, id) => list.find((x) => x.id === id);
export const NOW = new Date('2026-12-08T09:00:00Z');

export async function fetchJson(rel) {
  const res = await fetch(new URL(rel, import.meta.url));
  if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
  return res.json();
}
export async function fetchText(rel) {
  const res = await fetch(new URL(rel, import.meta.url));
  if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
  return res.text();
}

// Crawl static import graph starting from entry modules (relative URLs, ES modules only).
export async function moduleGraph(entries) {
  const graph = new Map();
  const queue = entries.map((e) => new URL(e, import.meta.url).href);
  while (queue.length) {
    const url = queue.pop();
    if (graph.has(url)) continue;
    const text = await (await fetch(url)).text();
    const specs = [...text.matchAll(/(?:import|export)\s+(?:[^'"()]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1] ?? m[2]);
    graph.set(url, { text, specs });
    for (const s of specs) if (s.startsWith('.')) queue.push(new URL(s, url).href);
  }
  return graph;
}
