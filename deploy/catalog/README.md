# On-demand trials

The [PikaPods list](https://www.pikapods.com/apps) was compared with the catalog on December 20, 2026. Of its 136 projects, Immich and Twenty already had pilots. The other 134 have entries in [apps.json](apps.json). Repo Arcade runs the projects on its own infrastructure. It has no connection to a PikaPods account.

## Release process

[releases.json](releases.json) is the shared allowlist for the launcher and Astro. Only `ready` and `isolated` have a trial. An isolated tab uses a browser opener policy that prevents reliable tab-close detection. Use End session or close the launcher. The other statuses indicate a build, startup, browser or terms check that has yet to pass. A browser check confirms that a private session opened an interactive first screen and was torn down. Setup, login and downstream workflows need separate testing.

A launch uses a pinned image, or builds one from the reviewed Dockerfiles. [entrypoints.json](entrypoints.json) holds the upstream commands. [images.mjs](../../pilot/images.mjs) supplies disposable configuration, dependencies, process startup and readiness checks. The public site receives only project metadata. Only the visitor who started the session can request the signed link and any per-trial credentials. Use fictional records and throwaway credentials. Avoid real mailboxes, API keys, personal data or vaults. The trials were reviewed for free, noncommercial, invite-only use by an individual. They are now open to everyone, which is a change in use: recheck the licenses, in particular the pinned licenses for [Joplin Server](https://github.com/laurent22/joplin/blob/3eb2260b60aae9dfd3017b44f37b47409bf1531d/packages/server/LICENSE.md), n8n, NocoDB, Directus and Journiv.

## Operations

- Keep one Render launcher process. The default cap is 100 starts in 24 hours and one simultaneous trial. A restart resets the counter. This is a capacity guard and cannot enforce a monthly bill.
- Keep `DAYTONA_API_KEY` only in the launcher environment. The key must be able to create and delete private sandboxes. Deployment and build credentials must stay out of guest machines.
- Use the US region. Create the shared dependency snapshots before enabling dependent projects. Their names use `repo-arcade-<type>-<first seven digest characters>` from [services.json](services.json), with the pinned image, one CPU, one GiB RAM (two for MongoDB), five GiB disk and an entrypoint of `sleep infinity`. The launcher verifies required snapshots on startup. Readeck has a separate saved image because its registry is rate limited. Run `node pilot/prepare-readeck.mjs` with a dedicated build key only when recreating that snapshot. The builder verifies the published archive checksum before upload. Forgejo uses the matching official release from the upstream mirror.
- Trials run in fresh private machines. Database services may be local to an app or run in a linked machine. Fider uses a local Mailpit inbox available at `/mail/` during its session. Public networking starts blocked. Apps with peer dependencies can reach only the listed private addresses. Idle stop is three minutes. A trial ends 10 minutes after the app is ready, and the provider destroys the machine 18 minutes after creation at the latest. Confirm cleanup in Daytona after any aborted deployment.
- Test the pinned package in a disposable private sandbox. Check consent, installation, login, one core action, redirects, the result after closing the tab and deletion of every linked machine. Add a release status only after a successful browser check. Deploy the launcher before the site.
- Feed refresh, outbound mail, cloud AI, integrations, scheduled workers, subscriptions and remote identity integrations may be unavailable. Some trials start at the installation wizard. Do not expect persistence.
- The [budget](../../docs/expansion.md) and [CSV](../../docs/expansion.csv) use the original one-image-per-app estimate. Real charges depend on cache retention, linked services, retries and runtime. The calculator has no billing or deployment access.

## Offline checks

Run these commands from the repository root with Node and Docker Compose v2 installed.

```sh
npm ci
npm ci --prefix pilot
npm run check:expansion
node deploy/catalog/plan.mjs actual
npm run expansion
npm test
npm test --prefix pilot
npm run check
npm run build
npm run test:e2e
```

The plan command prints a loopback-only Compose document with disposable secret placeholders. The Compose export is for review and stays disabled. Runtime-specific overrides live in the launcher. The optional `npm run compare:catalog` compares the public listing with the saved project IDs. It never adds a project to the allowlist.
