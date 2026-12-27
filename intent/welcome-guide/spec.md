# Spec: a guide for new people

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**The guide**

- R1. It opens by itself at the first login into a studio, for every role, also after an invitation.
- R2. It starts with a welcome by name. Then it has one step for each page in the person's own menu, in the same order. It opens that page and says in one or two short sentences what it is for.
- R3. Each step shows where the person is, such as "3 of 12", with "Next", "Back" and "Skip the guide".
- R4. The last step names the first thing to do: a studio creates a project, a team member opens the projects, a client looks at the projects they were invited to.
- R5. The page behind it stays usable. Text that is not saved is not lost by "Next".
- R6. A reload continues at the same step.

**Seeing it once**

- R7. After the end or after "Skip the guide", it does not open again, on any device.
- R8. "Show the guide again" in Settings, Account starts it from the beginning.
- R9. People who have an account today do not see it by themselves.

**When it waits**

- R10. It does not open while the studio demands two-factor login and the person has not turned it on, or while they are in no studio.

## Design

- **The steps come from the menu.** `useNavLinks` already knows which pages a person can open. A list holds one text for each page. The type check fails when a page has no text, so a new page cannot be forgotten.
- **A small card, not a window over the page.** At the bottom right on a computer, above the tabs on a phone. The page in the menu is marked as always.
- **"Next" and "Back" are links.** The warning for text that is not saved already works for links.
- **One new column**, `guideDoneAt` on the person. The migration `9i_welcome_guide` fills it for everyone who has an account.
- **One new address**, `POST /auth/me/guide-done`. It is not written into the log, because it is not a change that matters to a studio.
- **The current step is part of the address**, such as `/tickets?guide=4`. So a reload and the Back button of the browser work, and nothing has to be stored.
  Whoever opens another page from the menu during the first visit sees the step of that page.
- **The card "Getting started" on the dashboard stays.** The guide explains, the card tracks the real first tasks.
- No new package.

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Only pages they can open | R2. The steps are made from the person's own menu. |
| Phone, keyboard, screen reader | The card has a heading, and each new step is read aloud. Escape does not close it by accident. |
| Not blocking, nothing lost | R5. |

## Areas of concern

1. **Fixed text or AI?** Decided: fixed text. It costs nothing, answers at once, is never wrong and sends no data to another company.
   An AI that answers questions needs a paid key, limits against misuse, and a change of the privacy page. It can come later as its own change.
2. **Is one step for each page too long?** An owner gets 12 steps, a client 7. Decided: accept it, because the wish is to show all features, and "Skip the guide" is always there.
3. **Pages that need a paid plan**, such as Analytics on the free plan. Decided: show them, and say that they are part of a paid plan.
4. **When does it count as seen?** Decided: only after the end or "Skip the guide". Whoever closes the tab in the middle sees it again next time.
