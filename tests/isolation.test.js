import { describe, it, expect } from './harness.js';
import { moduleGraph, fetchText, fetchJson, reviewed } from './util.js';
import { COLLECTIONS, COLLECTION_NAMES } from '../site/js/schemas/index.js';
import { SIM_STORAGE_KEY } from '../site/js/game/store.js';

const rel = (url) => url.replace(/^.*\/(site|tools|data|tests)\//, '$1/');

describe('Game Lab / real-world isolation (static import graph)', () => {
  it('game modules import only game modules, the generic validator and the generic DOM helpers', async () => {
    const g = await moduleGraph(['../site/js/game/ui.js']);
    const allowed = ['site/js/game/', 'site/js/schemas/s.js', 'site/js/ui/dom.js'];
    for (const url of g.keys()) expect(allowed.some((a) => rel(url).startsWith(a))).toBe(true);
  });
  it('evidence modules, schemas, libs and pipeline never import the game module', async () => {
    const entries = ['../site/js/lib/integrity.js', '../site/js/ui/pages/home.js', '../site/js/ui/pages/accountability.js', '../site/js/ui/pages/agreements.js', '../site/js/ui/pages/patterns.js', '../site/js/ui/pages/forecasts.js', '../site/js/ui/pages/knowledge.js', '../site/js/ui/pages/sources.js', '../tools/pipeline/publish.js', '../data/reviewed/index.js'];
    const g = await moduleGraph(entries);
    for (const url of g.keys()) expect(rel(url).includes('/game/')).toBe(false);
  });
  it('only the router lazily loads the Game Lab, and it is a separate dynamic chunk', async () => {
    const main = await fetchText('../site/js/main.js');
    expect(main).toContain("import('./game/ui.js')");
    expect(/^import .*game/m.test(main)).toBe(false);
  });
  it('simulation records have no collection in the published real-world schemas and use their own storage key', () => {
    expect(COLLECTION_NAMES.some((n) => /game|simulation/i.test(n))).toBe(false);
    expect(SIM_STORAGE_KEY).toContain('sim');
  });
  it('browser storage is touched only by the Game Lab store', async () => {
    const g = await moduleGraph(['../site/js/main.js', '../site/js/game/ui.js']);
    for (const [url, { text }] of g) if (!rel(url).endsWith('game/store.js')) expect(/localStorage|sessionStorage|indexedDB/.test(text)).toBe(false);
  });
  it('no real-world record references a GameRun/GameScenario id, except knowledge nodes that name a run as a simulated illustration', () => {
    const d = reviewed();
    for (const [name, recs] of Object.entries(d)) for (const r of recs) {
      const t = JSON.stringify(r);
      if (name !== 'knowledgeNodes') expect(/"(run|scn|gamerun)_[a-z0-9_.-]+"/.test(t)).toBe(false);
    }
    for (const n of d.knowledgeNodes.filter((x) => x.simulationRunRef)) { expect(n.kind).toBe('game_achievement'); expect(n.basis).toBe('simulated'); }
  });
  it('simulation outputs never appear as evidence: no claim, source, pattern evidence or forecast evidence cites a simulation', () => {
    const d = reviewed();
    for (const name of ['claims', 'sources', 'patternEvidence', 'forecasts', 'patternAssessments']) for (const r of d[name]) expect(/simulat|game lab|gamerun/i.test(JSON.stringify(r))).toBe(false);
  });
});

describe('browser bundle safety and base-path independence (no build step)', () => {
  it('has no secret-bearing or external network calls: fetch only reads same-origin snapshots; no http(s) endpoints in code', async () => {
    const g = await moduleGraph(['../site/js/main.js', '../site/js/game/ui.js']);
    for (const [url, { text }] of g) {
      const code = text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      const urls = [...code.matchAll(/https?:\/\/[^\s'"`)]+/g)].map((m) => m[0]);
      for (const u of urls) expect(u).toBe('http://www.w3.org/2000/svg'); // SVG namespace identifier, not a request
      if (!rel(url).endsWith('ui/data.js')) expect(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(code)).toBe(false);
      expect(/process\.env|import\.meta\.env|\bapi[_-]?key\b|Authorization:|Bearer\s/i.test(code)).toBe(false);
      expect(/\beval\s*\(|new Function|document\.write|innerHTML|outerHTML|insertAdjacentHTML/.test(code)).toBe(false);
    }
  });
  it('index.html uses only relative URLs and a restrictive Content-Security-Policy', async () => {
    const html = await fetchText('../site/index.html');
    expect(html).toContain("connect-src 'self'");
    expect(html).toContain("default-src 'self'");
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) { const v = m[1]; if (v.startsWith('#')) continue; expect(/^(https?:)?\/\//.test(v) || v.startsWith('/')).toBe(false); }
  });
  it('the data base URL is derived from the module location, so any GitHub Pages sub-path works', async () => {
    const src = await fetchText('../site/js/ui/data.js');
    expect(src).toContain("new URL('../../data/published/', import.meta.url)");
    const css = await fetchText('../site/css/styles.css');
    expect(/url\(\s*['"]?\//.test(css)).toBe(false);
  });
  it('the browser can never hold repository write credentials: no pipeline code is reachable from the site entry', async () => {
    const g = await moduleGraph(['../site/js/main.js', '../site/js/game/ui.js']);
    for (const url of g.keys()) expect(rel(url).startsWith('tools/')).toBe(false);
  });
  it('configuration and registry contain credential NAMES only, never values', async () => {
    const cfg = JSON.stringify(await fetchJson('../config/civic-signal.config.json'));
    expect(/sk-|ghp_|AKIA|Bearer/.test(cfg)).toBe(false);
    for (const p of reviewed().providers) if (p.credentialEnvVar) expect(p.credentialEnvVar).toMatch(/^[A-Z][A-Z0-9_]+$/);
  });
});
