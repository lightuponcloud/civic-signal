// SOURCE REGISTRY. Every real provider below is only a LEAD from the project owner's research summary
// dated 2026-12-08. None has been re-verified against official documentation, methodology, API/download
// docs or terms by this project. They are therefore "candidate", with unverified URLs set to null, and
// are blocked from publishing by the provider gate. Homepages are listed as leads only (homepageVerified=false).
import { fixture, seed } from './_helpers.js';

const unverifiedChecks = { dataExists: 'not_verified', accessible: 'not_verified', processable: 'not_verified', legallyUsableInPublicAnalysis: 'not_verified' };

const candidate = (id, o) =>
  seed(id, {
    version: '0.0.0-unverified',
    homepageVerified: false, documentationUrl: null, termsUrl: null, apiOrDownloadUrl: null,
    providerStatus: 'candidate', checks: unverifiedChecks, redistribution: 'not_verified', publicDisplayAllowed: false,
    termsChangedSinceReview: false, verifiedOn: null, lastReviewedOn: null, owner: null, reviewer: null,
    granularityAndKeyFields: 'Not verified.', updateCadence: 'Not verified.',
    authQuotaCost: 'Not verified.', attributionRedistribution: 'Not verified; do not redistribute until terms are reviewed.',
    permittedUses: [], prohibitedUses: ['Public redistribution before terms are verified'],
    ...o,
  });

const cov = (geographic, temporal) => ({ geographic, language: 'Not verified', temporal });

export const providers = [
  candidate('prov_ucdp', {
    name: 'Uppsala Conflict Data Program (UCDP)', category: 'conflict', classification: 'secondary', publisher: 'Uppsala University',
    officialHomepage: 'https://ucdp.uu.se/', accessMethod: 'bulk-file', credentialEnvVar: 'UCDP_API_TOKEN',
    coverage: cov('Global (per dataset; not verified)', 'Per dataset; not verified'),
    knownGapsAndBias: 'Each UCDP product has its own definition and threshold; thresholds for one series must not be generalized to others. Not yet reviewed.',
    leadNote: 'Preferred candidate for versioned conflict datasets (event, conflict, dyad). The research summary reported CC BY 4.0 and a token-based API: unverified. Pin dataset release; keep codebook and citation; accept a manually supplied versioned snapshot when no token is available.',
  }),
  candidate('prov_worldbank', {
    name: 'World Bank Indicators API', category: 'indicator', classification: 'secondary', publisher: 'World Bank',
    officialHomepage: 'https://data.worldbank.org/', accessMethod: 'api', credentialEnvVar: null,
    coverage: cov('Per indicator; not verified', 'Per indicator; not verified'),
    knownGapsAndBias: 'Contextual series only. Indicators are revised; some carry third-party restrictions. Never read as causal evidence.',
    leadNote: 'Contextual time series. Verify endpoint, indicator definitions, revision behavior and attribution before enabling.',
  }),
  candidate('prov_congress_gov', {
    name: 'Congress.gov API (United States)', category: 'legislative', classification: 'primary', publisher: 'Library of Congress',
    officialHomepage: 'https://www.congress.gov/', accessMethod: 'api', credentialEnvVar: 'CONGRESS_API_KEY',
    coverage: cov('United States federal legislation only', 'Per collection; not verified'),
    knownGapsAndBias: 'US legislative records only. Does not imply any global legislative coverage.',
    leadNote: 'US-only official-action provider. Requires an API key kept in the trusted runner secret store. Verify docs, collection coverage and terms first.',
  }),
  candidate('prov_gdelt', {
    name: 'GDELT (discovery only)', category: 'news_discovery', classification: 'discovery_only', publisher: 'The GDELT Project',
    officialHomepage: 'https://www.gdeltproject.org/', accessMethod: 'api', credentialEnvVar: null,
    coverage: cov('Not verified', 'Not verified'),
    knownGapsAndBias: 'Machine-coded media events. Does not verify that an event occurred or establish responsibility.',
    prohibitedUses: ['Publishing a GDELT-coded event as verified fact', 'Attribution or forecast claims from GDELT output alone'],
    leadNote: 'Discovery/leads only. Every output is an unverified lead pending source-level corroboration.',
  }),
  candidate('prov_un_treaty_collection', {
    name: 'UN Treaty Collection / Status of Treaties (MTDSG)', category: 'treaty', classification: 'primary', publisher: 'United Nations (Treaty Section)',
    officialHomepage: 'https://treaties.un.org/', accessMethod: 'manual-review', credentialEnvVar: null,
    coverage: cov('Instruments deposited with the UN Secretary-General only (not verified)', 'Not verified'),
    knownGapsAndBias: 'Does not cover all multilateral agreements or any bilateral agreements outside deposit.',
    leadNote: 'Candidate authoritative status source for UN-SG-deposited instruments. Research found no verified public API or open bulk-reuse license. Use reviewed manual import / link-out only; do not scrape.',
  }),
  candidate('prov_unts', {
    name: 'United Nations Treaty Series (UNTS)', category: 'treaty', classification: 'primary', publisher: 'United Nations (Treaty Section)',
    officialHomepage: 'https://treaties.un.org/', accessMethod: 'manual-review', credentialEnvVar: null,
    coverage: cov('Registered treaty texts; registration is non-exhaustive', 'Not verified'),
    knownGapsAndBias: 'Not a complete current-status registry.',
    leadNote: 'Candidate source for registered treaty texts. Verify access and reuse rights independently.',
  }),
  candidate('prov_informea', {
    name: 'InforMEA Treaties (OData)', category: 'treaty', classification: 'secondary', publisher: 'InforMEA initiative (participating secretariats)',
    officialHomepage: 'https://www.informea.org/', accessMethod: 'manual-review', credentialEnvVar: null,
    coverage: cov('Participating multilateral environmental agreements only', 'Not verified'),
    knownGapsAndBias: 'Not a general treaty corpus.',
    leadNote: 'Verify current official endpoint, fields, participating secretariats, freshness and redistribution rights. Reuse license not verified.',
  }),
  candidate('prov_cow', {
    name: 'Correlates of War (COW) datasets', category: 'conflict', classification: 'secondary', publisher: 'Correlates of War Project',
    officialHomepage: 'https://correlatesofwar.org/', accessMethod: 'bulk-file', credentialEnvVar: null,
    coverage: cov('Per dataset; not verified', 'Longer historical coverage per dataset; cutoff not verified'),
    knownGapsAndBias: 'Each dataset has its own definition, release and cutoff. COW state codes are a crosswalk source only via reviewed mappings.',
    leadNote: 'Historical complement. Disabled interface plus fixture only.',
  }),
  candidate('prov_comtrade', {
    name: 'UN Comtrade', category: 'trade', classification: 'secondary', publisher: 'United Nations Statistics Division',
    officialHomepage: 'https://comtrade.un.org/', accessMethod: 'api', credentialEnvVar: 'UN_COMTRADE_API_KEY',
    coverage: cov('Reporter-dependent; not verified', 'Not verified'),
    knownGapsAndBias: 'Public-preview limits, paid/bulk access and classification coverage unverified.',
    leadNote: 'Optional next-stage trade indicator source. Not an MVP dependency.',
  }),
  candidate('prov_sipri', {
    name: 'SIPRI Arms Transfers Database', category: 'arms', classification: 'secondary', publisher: 'Stockholm International Peace Research Institute',
    officialHomepage: 'https://www.sipri.org/databases/armstransfers', accessMethod: 'link-only', credentialEnvVar: null,
    coverage: cov('Not verified', 'Not verified'),
    knownGapsAndBias: 'Its measures do not equal total military capability or transaction value unless the methodology says so.',
    prohibitedUses: ['Public redistribution or derivative storage until written terms permit it'],
    leadNote: 'Redistribution terms not verified. Kept disabled for public display until written terms permit the intended storage and derivative use.',
  }),
  candidate('prov_acled', {
    name: 'ACLED', category: 'conflict', classification: 'secondary', publisher: 'Armed Conflict Location & Event Data (ACLED)',
    officialHomepage: 'https://acleddata.com/', accessMethod: 'api', credentialEnvVar: 'ACLED_API_KEY', redistribution: 'restricted',
    coverage: cov('Not verified', 'Not verified'),
    knownGapsAndBias: 'Material licensing and redistribution constraints reported in the research summary.',
    prohibitedUses: ['Scraping', 'Redistributing raw records', 'Training a substitute dataset', 'Public exposure before a suitable license explicitly permits it'],
    leadNote: 'Kept out of the public MVP. Do not scrape or redistribute.',
  }),
  candidate('prov_national_portals', {
    name: 'National treaty offices, parliaments, gazettes and budget portals (per-jurisdiction template)', category: 'national_portal', classification: 'primary',
    publisher: 'Per jurisdiction', officialHomepage: null, accessMethod: 'manual-review', credentialEnvVar: null,
    coverage: cov('None enabled; each jurisdiction must be reviewed individually', 'Not verified'),
    knownGapsAndBias: 'The registry is intentionally empty of verified jurisdictions. Do not claim completeness.',
    leadNote: 'Add one declared jurisdiction at a time after reviewing portal, language, coverage, update cadence, stable identifiers and terms.',
  }),
  fixture('prov_fixture_synthetic', {
    version: '1.0.0', name: 'Synthetic fixture set (demonstration only)', category: 'fixture', classification: 'synthetic_fixture',
    publisher: 'Civic Signal project (synthetic)', officialHomepage: null, homepageVerified: false, documentationUrl: null, termsUrl: null, apiOrDownloadUrl: null,
    accessMethod: 'manual-review', providerStatus: 'enabled',
    coverage: { geographic: 'Fictional states only', language: 'English', temporal: 'Fictional dates' },
    granularityAndKeyFields: 'Hand-written records covering every entity type, for demonstration and tests.',
    updateCadence: 'Updated by hand with the code.', authQuotaCost: 'None.', credentialEnvVar: null,
    attributionRedistribution: 'Project-authored synthetic content; no third-party rights involved.',
    knownGapsAndBias: 'Not real. Never to be read as findings about real people, countries or events.',
    permittedUses: ['Demonstration, testing, teaching'], prohibitedUses: ['Presentation as live or verified data'],
    checks: { dataExists: 'verified', accessible: 'verified', processable: 'verified', legallyUsableInPublicAnalysis: 'verified' },
    redistribution: 'permitted', publicDisplayAllowed: true, termsChangedSinceReview: false,
    verifiedOn: null, lastReviewedOn: null, owner: 'project maintainers', reviewer: null,
    leadNote: 'Synthetic fixtures. The only enabled provider in this repository.',
  }),
];
