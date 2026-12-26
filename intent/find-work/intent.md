# Intent: find work quickly

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

A board with many tasks can only be filtered by label. Nobody can search it or see only their own tasks.
The page of projects shows the date a project was created, but not how it is going.
Finished projects stand between the running ones.

## Proposed outcome

- A person finds one task on a full board within seconds.
- The page of projects answers "how is it going?" without opening each project.

## Affected users and systems

Everyone, clients included. The website, and the list of projects in the API. The database does not change.

## Constraints

- Clients still see only their own projects, and no internal tasks, also not in the numbers.
- It works on a phone.

## Open questions

- Should a filter stay when somebody leaves the board?
