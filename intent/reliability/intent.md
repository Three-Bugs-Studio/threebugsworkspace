# Intent: reliability

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

Studios and their clients will soon depend on this app every day. We checked what happens when something breaks:

- An email or a Slack message is tried once. When the mail server is down for a minute, or our server restarts
  at that moment, it is lost, and nobody knows.
- An update stops the old server at once, also in the middle of a request.
- Errors are only written to the log of the host, which keeps them for 7 days. Nobody is told. Errors in the browser
  are not recorded anywhere, and the visitor sees an empty page.
- The only way back after lost data is the 6 hours of our free database plan. A mistake that is found
  the next morning cannot be undone, and there is no copy outside of that one company.
- The login limit is counted in the memory of the server. A restart forgets it, and a second server would count on its own.
- Nobody has written down when one server is no longer enough, and what must change then.

## Proposed outcome

- A message that could not be sent is tried again, also after a restart. One that fails for good can be found.
- We hear about an error before a client writes to us.
- We can get the data of any of the last 14 days back, and a test proves this every night.
- The login limit holds across restarts and several servers.
- We know the limit of one server, and the steps after it.

## Affected users and systems

Everyone who gets emails, and whoever runs the server. The API, the database (one new migration), the website
(an error page), GitHub Actions and the privacy page.

## Constraints

- It must still run on the free plans. The database must be able to sleep, so nothing may ask it every few seconds.
- The repository is public. No copy of the database may ever be reachable through it.
- No Redis. It was removed because nothing used it.
- What we send to a monitoring service must not contain messages, passwords, email addresses or links with a token.
- A migration must work with the old server too.

## Open questions

None. The decisions are in the spec.
