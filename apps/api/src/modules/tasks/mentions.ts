/** Finds the people written as "@Full Name". */
export function findMentions<T extends { name: string }>(body: string, people: T[]): T[] {
  let text = body.toLowerCase();
  // Longest name first, so that "@Ann Lee" does not also count as "@Ann".
  const names = [...new Set(people.map(({ name }) => name.trim().toLowerCase()))]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const mentioned = new Set<string>();
  for (const name of names) {
    const parts = text.split(`@${name}`);
    // A letter right after the name means that it is a different, longer name.
    const isMentioned = parts.slice(1).some((rest) => !/^[\p{L}\p{N}]/u.test(rest));
    if (!isMentioned) continue;
    mentioned.add(name);
    text = parts.reduce((joined, rest) => joined + (/^[\p{L}\p{N}]/u.test(rest) ? `@${name}` : ' ') + rest);
  }
  return people.filter(({ name }) => mentioned.has(name.trim().toLowerCase()));
}
