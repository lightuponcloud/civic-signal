// Provider gate + adapter contract. No adapter performs live network calls in this MVP:
// every real endpoint is unverified, so adapters are disabled interfaces.

// Providers that must never publish publicly until written rights are confirmed, regardless of config tampering.
export const HARD_BLOCKED_PROVIDERS = new Set(['prov_acled', 'prov_sipri']);
export const VERIFICATION_MAX_AGE_DAYS = 180;

export class ProviderDisabledError extends Error {
  constructor(providerId, reasons) {
    super(`Provider ${providerId} is not permitted to run/publish: ${reasons.join('; ')}`);
    this.providerId = providerId;
    this.reasons = reasons;
  }
}

const daysBetween = (isoDate, now) => Math.floor((now.getTime() - Date.parse(isoDate + 'T00:00:00Z')) / 86400000);

// Can this provider's records be PUBLISHED? Returns { allowed, reasons[] }.
export function providerPublishGate(p, now, { maxAgeDays = VERIFICATION_MAX_AGE_DAYS } = {}) {
  const reasons = [];
  if (p.dataClass === 'fixture') {
    return p.providerStatus === 'enabled' ? { allowed: true, reasons: [], label: 'fixture' } : { allowed: false, reasons: ['fixture provider is not enabled'] };
  }
  if (HARD_BLOCKED_PROVIDERS.has(p.id)) reasons.push('restricted/unclear redistribution rights: blocked from public display until written terms permit it');
  if (p.providerStatus !== 'enabled') reasons.push(`provider status is "${p.providerStatus}", not "enabled"`);
  for (const [k, v] of Object.entries(p.checks)) if (v !== 'verified') reasons.push(`check "${k}" is ${v}`);
  if (!p.verifiedOn) reasons.push('never verified');
  else if (daysBetween(p.verifiedOn, now) > maxAgeDays) reasons.push(`verification expired (older than ${maxAgeDays} days)`);
  if (p.termsChangedSinceReview) reasons.push('terms/API/dataset release changed since last review; connector paused pending maintainer review');
  if (p.redistribution !== 'permitted') reasons.push(`redistribution is "${p.redistribution}"`);
  if (!p.publicDisplayAllowed) reasons.push('public display not allowed');
  if (p.classification === 'discovery_only') reasons.push('discovery-only source: output may appear only as unverified leads, never as verified records');
  if (!p.termsUrl || !p.documentationUrl) reasons.push('terms/documentation URL not verified');
  return { allowed: reasons.length === 0, reasons };
}

// Can the collector RUN against this provider? Needs credentials in the runner environment (names only checked).
export function providerCollectGate(p, now, env = {}) {
  const pub = providerPublishGate(p, now);
  const reasons = [...pub.reasons];
  if (p.credentialEnvVar && !env[p.credentialEnvVar]) reasons.push(`credential ${p.credentialEnvVar} is not present in the runner environment`);
  if (p.accessMethod === 'manual-review' || p.accessMethod === 'link-only') reasons.push(`access mode "${p.accessMethod}" does not allow automated collection`);
  if (!p.apiOrDownloadUrl && p.accessMethod !== 'manual-review' && p.accessMethod !== 'link-only') reasons.push('no verified API/download URL');
  return { allowed: reasons.length === 0, reasons: [...new Set(reasons)] };
}

// Adapter contract (documented; extend per provider after verification).
export class ProviderAdapter {
  constructor(descriptor) { this.descriptor = descriptor; }
  get id() { return this.descriptor.id; }
  // Subclasses implement `fetchRaw(ctx)` returning { datasetRelease, query, records }. Nothing is implemented in the MVP.
  async fetchRaw() { throw new Error('not implemented: no verified endpoint'); }
  async collect(now, env = {}, ctx = {}) {
    const gate = providerCollectGate(this.descriptor, now, env);
    if (!gate.allowed) throw new ProviderDisabledError(this.id, gate.reasons);
    return this.fetchRaw(ctx);
  }
}

// Manual, versioned snapshot import (e.g. a UCDP dataset downloaded by a maintainer) - no network, no token.
export function manualImport(provider, { datasetRelease, records, retrievedAt, query = 'manual import' }) {
  if (provider.providerStatus === 'retired' || provider.providerStatus === 'paused') throw new ProviderDisabledError(provider.id, [`provider is ${provider.providerStatus}`]);
  if (!datasetRelease) throw new Error('A manual import must pin the dataset release/version.');
  return { datasetRelease, query, records, retrievedAt, mode: 'manual-import' };
}

// Discovery-only providers (e.g. GDELT) produce leads that can never be promoted to facts without corroboration.
export function toDiscoveryLeads(provider, items) {
  if (provider.classification !== 'discovery_only') throw new Error('toDiscoveryLeads is for discovery-only providers');
  return items.map((it, k) => ({ leadId: `lead_${provider.id}_${k}`, providerId: provider.id, title: it.title, url: it.url, seenAt: it.seenAt, status: 'unverified_lead', note: 'Discovery signal only. Retrieve and assess the underlying article or primary record before any claim.' }));
}
