# Plan: find work quickly

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**API**

- `apps/api/src/core/prisma/project-progress.ts` (new): counts the progress, moved out of `dashboard.service.ts`
- `apps/api/src/modules/projects/`: order and progress in the repository and the service
- `packages/types/src/index.ts`: `progress` in the listed project
- `apps/api/test/app.e2e-spec.ts`

**Website**

- `features/kanban/filter-tasks.ts` (new) with its test, `components/task-filters.tsx` (new), `components/project-tasks.tsx`
- `features/projects/components/`: `project-card.tsx`, `project-list.tsx`, and the progress bar shared with `project-progress.tsx`

## Order of work

1. Move the counting of progress. The dashboard tests must still pass (R6).
2. Order and progress in the list of projects (R6, R7, R9).
3. Cards and the search field for projects (R6, R8).
4. The filter function with its test, then the bar on the board (R1 to R5).
5. All checks, then the browser: desktop, phone, dark and light.

## Risks

- **A task that is dragged while a filter is on.** Its new place must be right among all tasks, not only the shown ones.
  The label filter has the same situation today, so its behaviour stays and gets a browser test.
- **A new task that does not fit the filter** seems to vanish. The line "3 of 41" and the clear button explain it.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2, R3 | Unit test of the filter function: text, number, me, nobody, and all together. |
| R4, R5 | Browser: count, clear, nothing found. Screenshots on desktop and phone. |
| R6, R7, R8 | End-to-end: numbers, order over two pages, search. |
| R9 | End-to-end: a client does not get an internal task in the numbers. |
