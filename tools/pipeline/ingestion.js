// Raw ingestion snapshots, retries and rate limiting (idempotent, reproducible).
import { canonicalize, sha256Hex } from './hash.js';

export const TRANSFORM_VERSION = 'normalize/0.1.0';

// Raw -> snapshot descriptor. The same inputs always give the same id (idempotent).
export async function createIngestionSnapshot({ provider, datasetRelease, retrievedAt, query, records, transformVersion = TRANSFORM_VERSION }) {
  const checksum = await sha256Hex(canonicalize(records));
  return {
    id: `ing_${provider.id}_${checksum.slice(0, 16)}`,
    stage: 'raw', // raw -> reviewed -> published are separate stores; raw is never served by the site
    providerId: provider.id, providerVersion: provider.version, datasetRelease, retrievedAt,
    query, recordCount: records.length, checksum, transformVersion,
    validationStatus: 'unvalidated', reviewStatus: 'unreviewed',
    containsSecrets: false,
  };
}

export async function withRetry(fn, { retries = 3, baseMs = 500, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), shouldRetry = () => true } = {}) {
  let attempt = 0;
  for (;;) {
    try { return await fn(attempt); } catch (err) {
      if (attempt >= retries || !shouldRetry(err)) throw err;
      await sleep(baseMs * 2 ** attempt);
      attempt++;
    }
  }
}

export class RateLimiter {
  constructor({ minIntervalMs, now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    this.minIntervalMs = minIntervalMs; this.now = now; this.sleep = sleep; this.last = -Infinity;
  }
  async wait() {
    const delta = this.now() - this.last;
    if (delta < this.minIntervalMs) await this.sleep(this.minIntervalMs - delta);
    this.last = this.now();
  }
}

// Defence in depth: refuse to persist anything that looks like a credential.
const SECRET_PATTERNS = [/\bsk-[A-Za-z0-9]{16,}/, /\bghp_[A-Za-z0-9]{20,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bBearer\s+[A-Za-z0-9._-]{20,}/i, /\bapi[_-]?key\\?["']?\s*[:=]\s*\\?["'][A-Za-z0-9]{16,}/i];
export function findSecrets(text) {
  return SECRET_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
}
