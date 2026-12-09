// Coverage manifest generated from provider registry state + snapshots (never hard-coded claims).
import { providerPublishGate } from './providers.js';

const TREATY_CATEGORIES = new Set(['treaty', 'fixture']);

export function buildCoverageManifest({ providers, snapshots = [], now, snapshotDate }) {
  const entries = providers.map((p) => {
    const gate = providerPublishGate(p, now);
    const fixture = p.dataClass === 'fixture';
    const snaps = snapshots.filter((s) => s.providerId === p.id);
    let state = 'blocked';
    if (gate.allowed) state = fixture ? 'fixture_only' : snaps.length ? 'publishing' : 'enabled_no_snapshot';
    else if (p.providerStatus === 'candidate') state = 'candidate_not_verified';
    else if (p.providerStatus === 'paused') state = 'paused';
    else if (p.providerStatus === 'retired') state = 'retired';
    return {
      id: p.id, name: p.name, category: p.category, classification: p.classification, accessMethod: p.accessMethod,
      providerStatus: p.providerStatus, state, dataClass: p.dataClass,
      blockers: gate.allowed ? [] : gate.reasons, verifiedOn: p.verifiedOn, lastReviewedOn: p.lastReviewedOn,
      coverage: p.coverage, knownGapsAndBias: p.knownGapsAndBias, snapshotCount: snaps.length,
    };
  });
  const liveTreaty = entries.filter((e) => e.dataClass === 'live' && TREATY_CATEGORIES.has(e.category) && e.state === 'publishing');
  const fixtureProviders = entries.filter((e) => e.state === 'fixture_only');

  let statement;
  if (liveTreaty.length === 0) {
    statement = `No live treaty source is enabled. The agreement views in this snapshot (${snapshotDate}) show clearly labeled synthetic fixtures only, so they cover no real-world agreements. "No qualifying agreement found in covered sources" here describes the fixture set only and says nothing about any real country pair.`;
  } else {
    const names = liveTreaty.map((e) => `${e.name} (${e.coverage.geographic}; ${e.coverage.temporal})`).join('; ');
    statement = `This view covers ${names} as of ${snapshotDate}. "No qualifying agreement found in covered sources" means none matching these filters was identified in those sources. It does not prove that no agreement exists outside this coverage. Bilateral treaties, instruments deposited elsewhere, non-registered agreements and national records may be missing.`;
  }

  return {
    generatedAt: now.toISOString(), snapshotDate, providers: entries,
    liveProviderCount: entries.filter((e) => e.dataClass === 'live' && (e.state === 'publishing')).length,
    fixtureProviderIds: fixtureProviders.map((e) => e.id),
    statement,
    exclusions: [
      'Bilateral treaties and instruments not covered by an enabled, verified source are excluded.',
      'Sources in candidate, paused or retired status, or with unresolved terms, are excluded from publication.',
      'ACLED and SIPRI remain blocked from public redistribution until written rights are confirmed.',
      'GDELT output (when enabled) is discovery-only and never published as verified fact.',
    ],
    completenessClaim: 'none',
  };
}
