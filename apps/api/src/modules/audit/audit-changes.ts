const SECRET = /password|token|secret|hash|avatar|^code$/i;

/** What changed between two versions of a record, as { field: { from, to } }. Secrets and pictures are left out. */
export function auditChanges(before: object | null, after: object | null) {
  // Through JSON, so that dates and lists compare by value.
  const [from, to] = [before, after].map((row) => JSON.parse(JSON.stringify(row ?? {})) as Record<string, unknown>);
  const changes: Record<string, { from?: unknown; to?: unknown }> = {};
  for (const field of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (field === 'updatedAt' || SECRET.test(field)) continue;
    if (JSON.stringify(from[field]) !== JSON.stringify(to[field])) {
      changes[field] = { from: from[field], to: to[field] };
    }
  }
  return changes;
}
