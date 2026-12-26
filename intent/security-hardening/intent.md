# Intent: security hardening

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

Studios keep the work, the messages and the pictures of their clients here. We checked five areas of security.
Studios are well separated, but these gaps are real:

- Another website can send a form to our API. It can log a visitor in to a foreign account without a word.
  The visitor then writes their work into the studio of a stranger.
- A page on a neighbor address, such as another subdomain of ours, can also change data in the name of a visitor
  who is logged in, and listen on their live connection.
- An answer of a company login works in any browser, not only in the one that started the login.
- A server with a forgotten setting starts anyway, and then sends links to `localhost`.
- Two packages that every visitor can reach have known security holes.
- Nothing proves on every change that studios stay separated. A new endpoint can forget it.

## Proposed outcome

- Only our own website can act for a person in their browser.
- A login finishes only in the browser where it started.
- A test tries every address of the API with the account of another studio, also the addresses we add later.
- A server with wrong settings does not start, and says why.

## Affected users and systems

Everyone who logs in, studios with a company login, and whoever runs the server. The API and its settings.
The website and the database do not change.

## Constraints

- Webhooks of GitHub, Vercel, Netlify and Paddle, and the company login, keep working. They come from other addresses on purpose.
- Programs that use a token instead of cookies keep working.
- Nobody is logged out by the update.
- No new dependency.

## Open questions

None. The decisions are in the spec.
