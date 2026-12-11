import { describe, it, expect } from './harness.js';
import { moduleGraph, fetchText, fetchJson } from './util.js';

const rel = (url) => url.replace(/^.*\/(site|tools|data|tests|config)\//, '$1/');

describe('Game Lab / real-world isolation (static import graph)', () => {
  it('game modules import only game modules, the generic validator and the generic DOM helpers', async () => {
    const g = await moduleGraph(['../site/js/game/ui.js']);
    const allowed = ['site/js/game/', 'site/js/schemas/s.js', 'site/js/ui/dom.js'];
    for (const url of g.keys()) expect(allowed.some((a) => rel(url).startsWith(a))).toBe(true);
  });
  it('real-world pages and libraries never import the game modules', async () => {
    const entries = ['../site/js/lib/kpis.js', '../site/js/lib/whatif.js', '../site/js/ui/pages/home.js', '../site/js/ui/pages/world.js', '../site/js/ui/pages/organizations.js', '../site/js/ui/pages/whatif.js', '../site/js/ui/pages/gamelab-real.js'];
    const g = await moduleGraph(entries);
    for (const url of g.keys()) expect(rel(url).includes('/game/')).toBe(false);
  });
  it('only the router loads the Game Lab (as a separate dynamic chunk) and mounts the real-countries section into its page', async () => {
    const main = await fetchText('../site/js/main.js');
    expect(main).toContain("import('./game/ui.js')");
    expect(main).toContain("import('./ui/pages/gamelab-real.js')");
    expect(/^import .*game/m.test(main)).toBe(false);
  });
  it('browser storage is not used by any module the site loads', async () => {
    const g = await moduleGraph(['../site/js/main.js', '../site/js/game/ui.js', '../site/js/ui/pages/gamelab-real.js']);
    for (const [, { text }] of g) expect(/localStorage|sessionStorage|indexedDB/.test(text)).toBe(false);
  });
  it('simulation outputs never appear in the published real-world data', async () => {
    for (const f of ['kpis', 'dyads', 'orgs', 'landmarks', 'signals']) expect(/simulat|game lab|gamerun|gamescenario/i.test(await fetchText(`../site/data/live/${f}.json`))).toBe(false);
  });
});

describe('browser bundle safety and base-path independence (no build step)', () => {
  it('has no secret-bearing or external network calls: fetch only reads same-origin data; no http(s) endpoints in code', async () => {
    const g = await moduleGraph(['../site/js/main.js', '../site/js/game/ui.js', '../site/js/ui/pages/gamelab-real.js']);
    for (const [url, { text }] of g) {
      const code = text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      const urls = [...code.matchAll(/https?:\/\/[^\s'"`)]+/g)].map((m) => m[0]);
      // the SVG namespace identifier is not a request; links to the project's own GitHub repository are plain anchors the reader may follow
      for (const u of urls) expect(u === 'http://www.w3.org/2000/svg' || u.startsWith('https://github.com/lightuponcloud/civic-signal')).toBe(true);
      if (!rel(url).endsWith('ui/data.js')) expect(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(code)).toBe(false);
      expect(/process\.env|import\.meta\.env|\bapi[_-]?key\b|Authorization:|Bearer\s/i.test(code)).toBe(false);
      expect(/\beval\s*\(|new Function|document\.write|innerHTML|outerHTML|insertAdjacentHTML/.test(code)).toBe(false);
    }
  });
  it('index.html uses only relative URLs (plus the author link and the canonical link) and a restrictive Content-Security-Policy', async () => {
    const html = await fetchText('../site/index.html');
    expect(html).toContain("connect-src 'self'");
    expect(html).toContain("default-src 'self'");
    for (const m of html.replace(/<link rel="canonical"[^>]*>/, '').matchAll(/<(?:link|script|img)[^>]*(?:href|src)="([^"]+)"/g)) { const v = m[1]; if (v.startsWith('#')) continue; expect(/^(https?:)?\/\//.test(v) || v.startsWith('/')).toBe(false); }
  });
  it('the data base URL is derived from the module location, so any GitHub Pages sub-path works', async () => {
    const src = await fetchText('../site/js/ui/data.js');
    expect(src).toContain("new URL('../../data/live/', import.meta.url)");
    const css = await fetchText('../site/css/styles.css');
    expect(/url\(\s*['"]?\//.test(css)).toBe(false);
  });
  it('the browser can never hold repository write credentials: no tools code is reachable from the site entry', async () => {
    const g = await moduleGraph(['../site/js/main.js', '../site/js/game/ui.js']);
    for (const url of g.keys()) expect(rel(url).startsWith('tools/')).toBe(false);
  });
  it('the organizations configuration holds no credentials', async () => {
    expect(/sk-|ghp_|AKIA|Bearer/.test(JSON.stringify(await fetchJson('../config/organizations.json')))).toBe(false);
  });
});
