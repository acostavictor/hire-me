/* Pure matching for a future trusted server-side digest job.
   This module never sends email or grants access to Firestore. */
const text = value => String(value ?? '').trim().toLowerCase();

function inArea(item, preference) {
  const zip = text(preference.zip);
  if (zip) return /^\d{5}$/.test(zip) && text(item.zip) === zip;
  const city = text(preference.city), state = text(preference.state);
  return !!city && /^[a-z]{2}$/.test(state) && text(item.city) === city && text(item.state) === state;
}

/** Returns only intentionally public, minimal cards for one user's digest.
 * The caller must obtain the verified address and consent from trusted backend
 * records, re-check unsubscribe immediately before sending, and provide durable
 * idempotency, delivery retries, schedule and an unsubscribe link. */
export function selectDigestItems(user, preference, items, since, until) {
  if (!user || user.emailVerified !== true || !preference || preference.enabled !== true ||
      !['worker', 'employer'].includes(user.role) || !Array.isArray(items)) return [];
  const start = Date.parse(since), end = Date.parse(until);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const trade = text(preference.trade);
  if (!trade) return [];
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id || seen.has(item.id)) continue;
    const created = Date.parse(item.createdAt);
    if (!Number.isFinite(created) || created < start || created >= end || !inArea(item, preference)) continue;
    if (user.role === 'worker') {
      if (item.kind !== 'job' || item.status !== 'open' || item.visibility !== 'public' || text(item.trade) !== trade) continue;
      result.push({ id: item.id, title: String(item.title || ''), city: String(item.city || ''), state: String(item.state || '') });
    } else {
      // A worker must explicitly opt in to public discovery; do not expose
      // contact details, email, street address or authorization information.
      if (item.kind !== 'worker' || item.visibility !== 'public' || item.available !== true || text(item.trade) !== trade) continue;
      result.push({ id: item.id, trade: String(item.trade || ''), city: String(item.city || ''), state: String(item.state || '') });
    }
    seen.add(item.id);
  }
  return result;
}
