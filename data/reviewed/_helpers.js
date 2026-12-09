// Builders for the reviewed store. Records are plain data; helpers only fill the shared base fields.
// Fixture records are SYNTHETIC. They describe no real person, government, agreement or event.

export const T0 = '2026-12-08T08:00:00Z';

const base = (dataClass, reviewStatus, authorId, authorType) => (id, extra) => ({
  id, schemaVersion: '1.0.0', namespace: 'real_world', dataClass,
  createdAt: T0, updatedAt: T0, reviewStatus,
  author: { id: authorId, type: authorType }, provenanceSourceIds: [],
  ...extra,
});

export const fixture = base('fixture', 'synthetic_fixture', 'fixture-author', 'human');
export const seed = base('live', 'unreviewed', 'project-seed', 'automation');
export const human = (id) => ({ id, type: 'human' });
export const model = (id) => ({ id, type: 'model' });
