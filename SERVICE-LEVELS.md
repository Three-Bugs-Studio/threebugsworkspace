# How reliable the app should be

This is a goal for ourselves. It is **not a contract**, and we promise it to nobody. [RECOVERY.md](RECOVERY.md) says how fast we want to be back after a big problem.

## The goal

**The app is there 99.5% of each month.** In a month of 30 days, it may be gone for 3 hours and 36 minutes in total.

It counts **from the day the API runs on the smallest paid plan of Render** and the database on a paid plan of Neon. On the free plans the server sleeps and needs about a minute to wake up, so no goal can be kept.

## What "there" means

Both of these answer with status 200 within 30 seconds:

| Address | What it proves |
| :--- | :--- |
| `https://workspace.3bstudio.me/login` | The website works |
| `https://api.workspace.3bstudio.me/api/v1/health/ready` | The API runs and reaches its database |

**Does not count as an outage:** work that we announced at least a day before, and problems of one person's own network. An outage of Render, Vercel or Neon **does** count, because people cannot use the app.

## Measure it

A server cannot report its own death, so a service from outside must ask.

1. Create an account at a service that watches websites. Many have a free plan, such as UptimeRobot or Better Stack.
2. Add both addresses from the table, every 5 minutes, with a limit of 30 seconds.
3. Let it send an email to somebody who reads it daily, after two failed tries in a row. One failure alone is often only the network.
4. Write the number of each month into the table below.

**While you are on the free plans:** use `https://api.workspace.3bstudio.me/api/v1/health` instead. `/health/ready` asks the database, and would keep it awake until its free hours are used up.

## When we miss it

1. Write down what happened, when it started, how we noticed, and what brought the app back.
2. Decide on one change that would have prevented it or made it shorter, and do that before new features.
3. Two months in a row below the goal: take the next bigger plan of what failed, or lower the goal honestly.

| Month | There | What happened |
| :--- | :--- | :--- |
| Not measured yet | | |

## A promise to customers

Not before three months of numbers, and not without a lawyer. A contract needs a number that we already keep, and a rule for what customers get back when we do not.
