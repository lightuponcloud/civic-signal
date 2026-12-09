// Access control for the review/publish pipeline. The browser has NO write capability.
// Model actors can only propose. Reviewers cannot approve their own work.

export const ROLE_PERMISSIONS = {
  collector: ['ingest_raw'],
  analyst: ['propose'],
  reviewer: ['review'],
  publisher: ['publish'],
  maintainer: ['enable_provider', 'configure', 'publish', 'add_correction', 'review'],
};

export const ACTIONS = ['ingest_raw', 'propose', 'review', 'publish', 'enable_provider', 'configure', 'add_correction', 'write_repository'];

// actor: { id, type: 'human'|'model'|'automation'|'browser', roles: string[] }
export function canPerform(actor, action, { record = null } = {}) {
  if (!ACTIONS.includes(action)) return { allowed: false, reason: `unknown action ${action}` };
  if (actor.type === 'browser') return { allowed: false, reason: 'the public browser client is read-only and holds no credentials' };
  if (actor.type === 'model') {
    return action === 'propose' ? { allowed: true } : { allowed: false, reason: 'model providers may only propose; approval and publication need a human reviewer' };
  }
  const granted = new Set((actor.roles ?? []).flatMap((r) => ROLE_PERMISSIONS[r] ?? []));
  if (!granted.has(action)) return { allowed: false, reason: `role(s) ${(actor.roles ?? []).join(', ') || '(none)'} do not grant ${action}` };
  if (action === 'review') {
    if (actor.type !== 'human') return { allowed: false, reason: 'reviews must be made by a human' };
    if (record && record.author?.id === actor.id) return { allowed: false, reason: 'a reviewer may not approve their own work' };
  }
  if (action === 'enable_provider' || action === 'configure') {
    if (actor.type !== 'human') return { allowed: false, reason: 'provider enablement and configuration need a human maintainer' };
  }
  if (action === 'write_repository') return { allowed: false, reason: 'direct repository writes are not a pipeline action; use reviewed pull requests' };
  return { allowed: true };
}
