/** Numbers of the tasks that a text mentions, such as "TASK-12" or the branch "feat/task-12-menu". */
export const findMentioned = (text: string) => collect(text, /(?<![a-z0-9])task-(\d{1,9})(?!\d)/gi);

/** Numbers of the tasks that a text finishes, such as "Fixes TASK-12". */
export const findClosed = (text: string) =>
  collect(text, /(?<![a-z])(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+task-(\d{1,9})(?!\d)/gi);

const collect = (text: string, pattern: RegExp) => [
  ...new Set([...text.matchAll(pattern)].map(([, number]) => Number(number))),
];
