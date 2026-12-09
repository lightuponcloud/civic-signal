// Minimal dependency-free schema validator (plain JavaScript, browser-safe).
// A schema is a function (value, path, issues) => void that pushes {path, message}.
// Usage: validate(schema, value) -> { ok, issues }

const fmt = (p) => (p.length ? p.join('.') : '(root)');
const push = (issues, path, message) => issues.push({ path: fmt(path), message });
const make = (fn, meta = {}) => Object.assign((v, p, i) => fn(v, p, i), meta);

const ID_RE = /^[a-z0-9][a-z0-9_.-]{2,100}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export const isRealDate = (str) => {
  if (!DATE_RE.test(str)) return false;
  const d = new Date(str + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
};

export const s = {
  string: ({ min = 0, max = 5000, pattern } = {}) =>
    make((v, p, i) => {
      if (typeof v !== 'string') return push(i, p, 'expected string');
      if (v.length < min) push(i, p, `must be at least ${min} characters`);
      if (v.length > max) push(i, p, `must be at most ${max} characters`);
      if (pattern && !pattern.test(v)) push(i, p, 'does not match required pattern');
    }),
  text: (min = 1, max = 2000) => s.string({ min, max }),
  id: () => s.string({ pattern: ID_RE, max: 101 }),
  date: () =>
    make((v, p, i) => {
      if (typeof v !== 'string' || !isRealDate(v)) push(i, p, 'expected a real YYYY-MM-DD date');
    }),
  datetime: () =>
    make((v, p, i) => {
      if (typeof v !== 'string' || !DT_RE.test(v) || Number.isNaN(Date.parse(v))) push(i, p, 'expected ISO-8601 date-time with timezone');
    }),
  url: () =>
    make((v, p, i) => {
      try {
        const u = new URL(v);
        if (u.protocol !== 'https:') push(i, p, 'URL must be https');
      } catch {
        push(i, p, 'expected a valid URL');
      }
    }),
  number: ({ min = -Infinity, max = Infinity, int = false } = {}) =>
    make((v, p, i) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return push(i, p, 'expected finite number');
      if (int && !Number.isInteger(v)) push(i, p, 'expected integer');
      if (v < min || v > max) push(i, p, `must be between ${min} and ${max}`);
    }),
  boolean: () => make((v, p, i) => { if (typeof v !== 'boolean') push(i, p, 'expected boolean'); }),
  literal: (lit) => make((v, p, i) => { if (v !== lit) push(i, p, `expected literal ${JSON.stringify(lit)}`); }),
  enum: (values) =>
    make((v, p, i) => { if (!values.includes(v)) push(i, p, `expected one of: ${values.join(', ')}`); }, { values }),
  array: (item, { min = 0, max = 500 } = {}) =>
    make((v, p, i) => {
      if (!Array.isArray(v)) return push(i, p, 'expected array');
      if (v.length < min) push(i, p, `needs at least ${min} item(s)`);
      if (v.length > max) push(i, p, `at most ${max} items`);
      v.forEach((x, k) => item(x, [...p, k], i));
    }),
  nullable: (inner) => make((v, p, i) => { if (v !== null) inner(v, p, i); }),
  any: () => make(() => {}),
  record: (item) =>
    make((v, p, i) => {
      if (v === null || typeof v !== 'object' || Array.isArray(v)) return push(i, p, 'expected object');
      for (const [k, x] of Object.entries(v)) item(x, [...p, k], i);
    }),
  // Optional marker: key may be absent (but not undefined-with-wrong-type).
  opt: (inner) => make((v, p, i) => { if (v !== undefined) inner(v, p, i); }, { optional: true }),
  // Strict object: unknown keys are rejected (this is how numeric payoffs etc. are kept out of schemas).
  object: (shape, refine) =>
    make((v, p, i) => {
      if (v === null || typeof v !== 'object' || Array.isArray(v)) return push(i, p, 'expected object');
      for (const k of Object.keys(v)) if (!(k in shape)) push(i, [...p, k], 'unknown field (schema is strict)');
      const before = i.length;
      for (const [k, sch] of Object.entries(shape)) {
        if (!(k in v)) {
          if (!sch.optional) push(i, [...p, k], 'required field missing');
          continue;
        }
        sch(v[k], [...p, k], i);
      }
      if (refine && i.length === before) refine(v, p, i, (path, msg) => push(i, [...p, ...[].concat(path)], msg));
    }),
};

export function validate(schema, value) {
  const issues = [];
  schema(value, [], issues);
  return { ok: issues.length === 0, issues };
}

export const assertValid = (schema, value, label = 'value') => {
  const r = validate(schema, value);
  if (!r.ok) throw new Error(`${label} failed validation: ` + r.issues.map((x) => `${x.path}: ${x.message}`).join('; '));
  return value;
};
