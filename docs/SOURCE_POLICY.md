# Source policy

All providers in `data/reviewed/providers.js` are **leads** from the project owner's research summary dated 2026-12-08. None has been verified. Do not enable one until every item below is done and recorded in the registry (`verifiedOn`, `reviewer`, URLs, `checks`).

## Verification checklist (per provider)

1. Re-open the official documentation, methodology, API/download documentation and terms. Record exact URLs (`documentationUrl`, `termsUrl`, `apiOrDownloadUrl`; `null` means not verified).
2. Record separately: data exists / is accessible / can be processed / may legally be stored, redistributed and used in public analysis.
3. Record coverage (geography, language, time), granularity and key fields, update/revision model, authentication, quota and cost, attribution and redistribution requirements, known gaps and bias, permitted and prohibited uses.
4. Pin dataset release/version. Preserve codebook and citation.
5. Set `providerStatus` to `verified`, then `enabled` only after a human maintainer review. The gate refuses to publish if verification is older than 180 days or `termsChangedSinceReview` is true; re-review pauses a connector.
6. Implement an adapter (`ProviderAdapter.fetchRaw`) against the verified endpoint only. Do not scrape where terms prohibit it. Credentials go in the runner's secret store; the registry stores only the variable name.

## Provider-specific constraints enforced in code

| Provider | Constraint |
|---|---|
| UN Treaty Collection / MTDSG, UNTS, InforMEA | `manual-review` / link-out only until automated reuse is cleared. Coverage statements may name them only when enabled and verified, and only for their verified scope (UN-SG-deposited instruments; participating environmental agreements). |
| UCDP | Version-pinned datasets; a maintainer may import a manually downloaded snapshot (`manualImport`). Thresholds from one UCDP product are not generalized. |
| COW | Entity mappings only via reviewed crosswalk records. |
| World Bank | Contextual series only; never converted to causal claims. |
| Congress.gov | US-only; API key from runner secrets (`CONGRESS_API_KEY`). |
| GDELT | Discovery-only. Output can only become unverified leads. |
| UN Comtrade, SIPRI, ACLED | Optional. SIPRI and ACLED are hard-blocked from public display by id until written terms permit it (changing the registry alone cannot unblock them; a code change and review are needed). |
| National portals | One declared jurisdiction at a time, after portal, language, coverage, cadence, identifiers and terms review. |

## Conflict datasets

Each dataset is shown with its own name, release, definition, threshold and time span. Counts from different datasets are never added or ranked (`combineCounts` throws). No country is labelled inherently conflict-prone. Actor IDs and labels are preserved; mapping to present-day entities lives in reviewed `EntityCrosswalk` records and may be `contested` or `unresolved`.

## Excerpts

Store short excerpts only (max 300 characters) and link to the source. Respect each source's terms; do not bypass paywalls or access controls.
