# Intent: enterprise readiness

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

A bigger studio, or the company it works for, asks four questions before it trusts us with its work.
We cannot answer them well today:

- **"Who logged in to our studio?"** The log of changes shows most logins with a password, but none with Google, GitHub
  or the company login, and no failed one. After a stolen password, nobody can see what happened.
- **"Can we set our own rules?"** A studio can demand its company login, and nothing else. A session never ends as long as
  somebody comes back each week, and an admin can invite any private address into the team by mistake.
- **"How long do you keep our data?"** The log of changes, with the IP address of each person, stays forever.
  So do notifications and old invitations. Our privacy page does not say how long.
- **"How reliable are you?"** We have no goal, and we do not measure it. We hear about an outage from the people it hits.

We also want to know if the database itself should separate the studios (row-level security), as a second wall behind our code.

## Proposed outcome

- An owner sees every login to the studio, also failed ones, and every change that the system made by itself.
- An owner can decide how long a session of the team lasts, and which addresses can join the team.
- Old personal data disappears by itself, and the privacy page says when.
- We have an honest goal for how often the app is there, and somebody tells us when it is not.
- The question of row-level security has an answer with reasons and numbers.

## Affected users and systems

Owners and admins of studios, their teams, everyone with a line in the log. The API, the settings page,
the log of changes, the privacy page, and one migration.

## Constraints

- Nobody is logged out by the update, and no studio gets a new rule that it did not choose.
- The log of changes stays protected: nobody can change it, or delete a fresh entry, also not our own server.
- The server from before the update works with the new database.
- We promise nothing that the free plans cannot keep.
- No new dependency.

## Open questions

They are in the spec under "Areas of concern".
