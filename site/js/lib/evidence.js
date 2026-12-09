// Citation enforcement and staleness helpers (browser-safe, pure).

const DAY = 86400000;

export function indexById(list) {
  return new Map(list.map((x) => [x.id, x]));
}

// Returns an array of problems for one claim against the source set.
export function checkClaimCitations(claim, sourcesById) {
  const problems = [];
  if (claim.kind === 'fact' && claim.sourceRefs.length === 0) problems.push('fact without source reference');
  for (const ref of claim.sourceRefs) {
    const src = sourcesById.get(ref.sourceId);
    if (!src) { problems.push(`unknown source ${ref.sourceId}`); continue; }
    if (!src.publisher || !src.title || !src.publishedAt || !src.url || !src.retrievedAt) problems.push(`source ${src.id} lacks publisher/title/date/url/retrieval timestamp`);
    if (src.kind === 'discovery_headline' && claim.kind !== 'recommendation_to_watch') {
      problems.push(`source ${src.id} is a headline/discovery signal; it cannot support a ${claim.kind} claim without the underlying article or primary record`);
    }
    if (Date.parse(src.retrievedAt) < Date.parse(src.publishedAt)) problems.push(`source ${src.id} retrieved before publication date`);
  }
  // A claim that is attributive or a forecast needs at least one non-headline source.
  if ((claim.kind === 'forecast' || claim.kind === 'causal_hypothesis') && claim.sourceRefs.length > 0) {
    const nonHeadline = claim.sourceRefs.some((r) => sourcesById.get(r.sourceId)?.kind !== 'discovery_headline');
    if (!nonHeadline) problems.push('forecast/causal claim rests only on headline signals');
  }
  return problems;
}

export function claimsAreCited(claimIds, claimsById, sourcesById) {
  const problems = [];
  for (const id of claimIds) {
    const c = claimsById.get(id);
    if (!c) { problems.push(`unknown claim ${id}`); continue; }
    for (const p of checkClaimCitations(c, sourcesById)) problems.push(`${id}: ${p}`);
  }
  return problems;
}

// Staleness: age in whole days between an ISO date(-time) and `now`.
export const ageInDays = (iso, now) => Math.floor((now.getTime() - Date.parse(iso)) / DAY);

export function isStale(lastChecked, staleAfterDays, now) {
  return ageInDays(lastChecked.length === 10 ? lastChecked + 'T00:00:00Z' : lastChecked, now) > staleAfterDays;
}

// Effective watch status: a recorded status older than its freshness window is displayed as "stale".
export function effectiveWatchStatus(signal, now) {
  if (isStale(signal.lastChecked, signal.staleAfterDays, now)) return { status: 'stale', recorded: signal.recordedStatus, stale: true };
  return { status: signal.recordedStatus, recorded: signal.recordedStatus, stale: false };
}

export function snapshotFreshness(generatedAt, now, staleAfterDays = 14) {
  const age = ageInDays(generatedAt, now);
  return { ageDays: age, stale: age > staleAfterDays, staleAfterDays };
}
