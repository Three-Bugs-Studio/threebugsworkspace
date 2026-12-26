# Spec: find work quickly

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Board and timeline**

- R1. A search field finds tasks by a part of the title, the description or the number, such as "TASK-12".
- R2. A choice "Assigned to" shows everyone, one person or nobody. The own name comes first, as "Me".
- R3. Search, person and labels work together, on the board and on the timeline.
- R4. With a filter on, the page says how many tasks are shown, such as "3 of 41", and one button clears everything.
- R5. When nothing fits, the page says so instead of showing empty columns.

**Projects**

- R6. Each card shows the progress, the number of late tasks and the next due date, as on the dashboard.
- R7. Projects come in this order: active, planned, on hold, completed, archived. Within each, the newest is first.
- R8. A search field finds projects by name.
- R9. Clients get the numbers only from tasks they may see.

## Design

- **The board filters in the browser.** All its tasks are already loaded there, so the API does not change.
  The rule is one function with a unit test, and the bar with the fields is its own component.
- **The list of projects gets `progress` from the API.** The dashboard already counts it.
  That code moves to one shared place, and both use it.
- **The order needs a small step in the API.** It reads the status of all projects of the studio, sorts them and loads one page.
- **The API can already search projects by name.** Only the field on the website is missing.

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Clients see only what they may | R9. The shared code uses the same rule for visible tasks as today. |
| Phone | The fields stand below each other and do not make the page wider. |

## Areas of concern

1. **Keeping the filter.** Decided: it is gone after leaving the board. A forgotten filter looks like lost tasks.
2. **Search over all projects at once.** Decided: not now. It needs its own page and its own rules for clients.
3. **Sorting reads all projects of a studio.** Decided: accepted. It is one small row each, and the dashboard does it today.
