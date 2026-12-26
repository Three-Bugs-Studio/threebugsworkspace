# Intent: delete an account or a studio

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

Nobody can delete their account or their studio in the app. They have to write an email, and somebody deletes the data by hand.
That is slow, easy to get wrong, and people have a right to it.

## Proposed outcome

- A person deletes their own account in the settings.
- An owner deletes the whole studio in the settings, and is not charged again.

## Affected users and systems

Everyone with an account. The API, the settings page, the privacy page, the database, Paddle, the storage for pictures.

## Constraints

- It cannot happen by accident, or by somebody at an open laptop.
- A studio does not lose its work because one person leaves.
- A deleted studio is never charged again.
- Personal data is really gone, not only hidden.

## Open questions

- What happens to the comments and tickets of a person who leaves?
- Should a deleted studio be kept for some days, in case it was a mistake?
