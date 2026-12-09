// Forecast revisions (append-only), resolution and scoring.

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function revisionsFor(forecastId, revisions) {
  return revisions.filter((r) => r.forecastId === forecastId).sort((a, b) => a.revisedOn.localeCompare(b.revisedOn) || a.createdAt.localeCompare(b.createdAt));
}

export function validateRevisionChain(forecast, revisions) {
  const problems = [];
  const chain = revisionsFor(forecast.id, revisions);
  if (chain.length === 0) { problems.push('no revision history (the initial estimate needs a first revision entry)'); return problems; }
  if (chain[0].oldEstimate !== null) problems.push('first revision must have oldEstimate = null');
  for (let k = 1; k < chain.length; k++) if (!same(chain[k].oldEstimate, chain[k - 1].newEstimate)) problems.push(`revision ${chain[k].id} does not start from the previous estimate (history was overwritten or skipped)`);
  if (!same(chain[chain.length - 1].newEstimate, forecast.currentEstimate)) problems.push('currentEstimate differs from the last revision');
  const ids = new Set(forecast.revisionIds);
  for (const r of chain) if (!ids.has(r.id)) problems.push(`revision ${r.id} missing from forecast.revisionIds`);
  return problems;
}

// Pure: returns a new forecast and a new revision; never mutates or deletes earlier entries.
export function reviseForecast(forecast, newEstimate, { revisionId, revisedOn, reason, evidenceClaimIds, revisedBy, now }) {
  const revision = {
    id: revisionId, schemaVersion: forecast.schemaVersion, namespace: 'real_world', dataClass: forecast.dataClass,
    createdAt: now, updatedAt: now, reviewStatus: forecast.dataClass === 'fixture' ? 'synthetic_fixture' : 'pending_review',
    author: revisedBy, provenanceSourceIds: [], forecastId: forecast.id, revisedOn,
    oldEstimate: forecast.currentEstimate, newEstimate, reason, evidenceClaimIds, revisedBy,
  };
  return {
    forecast: { ...forecast, currentEstimate: newEstimate, revisionIds: [...forecast.revisionIds, revisionId], updatedAt: now, reviewStatus: forecast.dataClass === 'fixture' ? forecast.reviewStatus : 'pending_review' },
    revision,
  };
}

export const brier = (p, occurred) => (p - (occurred ? 1 : 0)) ** 2;

// Estimate in force at the deadline (last revision made on or before the deadline).
export function estimateAtDeadline(forecast, revisions) {
  const chain = revisionsFor(forecast.id, revisions).filter((r) => r.revisedOn <= forecast.deadline);
  return chain.length ? chain[chain.length - 1].newEstimate : forecast.currentEstimate;
}

export function scoreForecast(forecast, revisions, resolution) {
  if (!resolution || resolution.outcome === 'unresolved' || resolution.outcome === 'annulled') return { scored: false, reason: 'unresolved or annulled outcomes are never scored' };
  const est = estimateAtDeadline(forecast, revisions);
  if (est.kind === 'qualitative' || est.probability === null) return { scored: false, reason: 'qualitative estimates have no numeric score' };
  const occurred = resolution.outcome === 'occurred';
  return { scored: true, brier: brier(est.probability, occurred), probability: est.probability, occurred, estimateKind: est.kind };
}

export function calibrationSummary(scores, minForClaim = 30) {
  const s = scores.filter((x) => x.scored);
  const n = s.length;
  const mean = n ? s.reduce((a, x) => a + x.brier, 0) / n : null;
  return {
    n, meanBrier: mean,
    caution: n < minForClaim
      ? `Only ${n} resolved, numerically scored forecast(s). This is far too small (and possibly selected) to say anything about calibration; scores are shown for transparency only.`
      : 'Scores summarise resolved binary forecasts in this snapshot only; they do not guarantee future accuracy.',
    calibrationClaimAllowed: n >= minForClaim,
  };
}

export function forecastState(forecast, resolution, now) {
  if (resolution?.outcome === 'occurred' || resolution?.outcome === 'did_not_occur') return 'resolved';
  if (resolution?.outcome === 'annulled') return 'annulled';
  return now.toISOString().slice(0, 10) > forecast.deadline ? 'past_deadline_unresolved' : 'open';
}

export function describeEstimate(est) {
  if (est.kind === 'qualitative') return `Qualitative confidence: ${est.qualitative}`;
  const pct = `${Math.round(est.probability * 100)}%`;
  return est.kind === 'documented_probability' ? `${pct} (documented method)` : `${pct} (uncalibrated model output - not a calibrated probability)`;
}
