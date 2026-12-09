# data/raw

Unreviewed ingestion snapshots and model proposals. Contents are git-ignored and are never deployed or read by the website.
Each ingestion snapshot records provider id and version, dataset release, retrieval time, query/filters, record count,
SHA-256 checksum, transformation version and validation/review status (see `tools/pipeline/ingestion.js`).
Nothing here may contain credentials. Nothing here is published until it passes review and the publication gate.
