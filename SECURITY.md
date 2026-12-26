# Security

## Report a problem

Please do not open a public issue. Write to <threebugstudio@gmail.com>. Say what you did and what happened. Do not look at the data of other people to prove it.

## Known holes in packages

Every pull request, and a check every Monday, looks for known holes in the packages of the product (`pnpm run audit:prod`). A hole rated high or critical makes it fail.

When that happens:

1. Update the package: `pnpm update -r --no-save <package>`. Is it deep inside another one? Add a line to `overrides` in `package.json`.
2. Is there no safe version yet, or is it a big step? Read the report, and check if somebody can reach the hole in our app.
3. Only if nobody can: add its number to `pnpm.auditConfig.ignoreGhsas` in `package.json`, and a line with the reason below.

### Accepted for now

| Package | Report | Rated | Why it does not reach us | Gone with |
| :--- | :--- | :--- | :--- | :--- |
| `zod` 3 | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | High | It needs a very long list from a stranger. We check only our own settings with it, and forms in the browser of the person who fills them in. | zod 4 |
| `@nestjs/core` 10 | [GHSA-36xv-jgw5-4q75](https://github.com/advisories/GHSA-36xv-jgw5-4q75) | Moderate | It is about Server-Sent Events. We do not use them. | NestJS 11 |
| `file-type` | [GHSA-5v7r-6r5c-r473](https://github.com/advisories/GHSA-5v7r-6r5c-r473), [GHSA-j47w-4g3g-c36v](https://github.com/advisories/GHSA-j47w-4g3g-c36v) | Moderate | NestJS brings it for checking uploaded files. We do not use that part. | NestJS 11 |

Only the first one is on the ignore list, because moderate ones do not make the check fail.
