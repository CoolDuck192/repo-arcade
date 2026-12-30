# Repo Arcade

An arcade hall of open-source projects. Browse 408 of them by floor and category, read the source at a pinned commit, and try 145 in a private, disposable sandbox for 10 minutes with no account. It uses Astro, React, TypeScript and Tailwind. Search, a command bar, bookmarks, a score table sorted by stars, and three screen tints work in the browser.

![The Repo Arcade catalog](docs/arcade.png)

The [catalog](https://repo-arcade.onrender.com/) and the [launcher](https://repo-arcade-play.onrender.com/) run on Render. Trials are open to everyone, with no account and no invite. A trial lasts 10 minutes from the moment the app is ready, and one runs at a time. Each details panel checks availability before offering Play. The launcher hosts the original four trials and the enabled expansion in disposable Daytona sandboxes. See [app setup and optional ElevenLabs speech](docs/app-pilots.md), [GNM](docs/gnm-pilot.md), the [hosting comparison](docs/hosting.md) and [cost calculator](docs/costs.html).

Open Details to visit the upstream repository. Source opens the pinned revision or the vendor repository for a binary release. The tint menu also offers Pause attract mode. The animation respects reduced motion preferences.

Press `/` for the command list: `/run <project>`, `/search <text>`, `/category <name>`, `/group <name>`, `/trials`, `/top`, `/list`, `/grid`, `/random`, `/saved`, `/theme <name>`, `/explore` and `/help`. An unknown command says so and never turns into a search.

## What is in the catalog

Every project sits in one of 44 categories, and the categories sit on seven floors: Self-hosted apps, AI, Developer tools, Creative and games, Edge computing, Edge AI and Simulators. [categories.json](src/data/categories.json) holds the list.

- **145 projects with a trial.** They have a reviewed, pinned build that the launcher can start.
- **263 source-only listings** in [listings.json](src/data/listings.json). They show the repository at a pinned commit and have no trial. They come from [GitHub trending](https://github.com/trending), the [Awesome Edge Computing](https://github.com/qijianpeng/awesome-edge-computing) list and our own picks. `npm run refresh:listings` updates their commits, versions and star counts through the signed-in `gh` command or `GITHUB_TOKEN`.

## Projects with a trial

The 145 projects with a trial include all 136 on the PikaPods reference list, GNM, VoiceStudio, [Argus for Windows](docs/argus.md), [Proof of Humanity](deploy/web4/README.md) and [LibreDesk, ServerBox, Dozzle, Kin and Live2D Forge](deploy/extra/README.md). See the [browser and cleanup checks for the 134 PikaPods additions](docs/trial-checks.md). Trials start at the first screen and may require temporary setup.

The [134-app expansion budget](docs/expansion.md), [desktop calculator](docs/expansion.html), [per-app table](docs/expansion.csv) and [private configurations](deploy/catalog/README.md) cover 134 projects beyond the original four. [Trial status](deploy/catalog/releases.json) controls the launcher and catalog. The budget models a snapshot per project. The deployed setup uses shared dependency snapshots and on-demand app images. Run `npm run expansion` to refresh the estimates. A local `npm run preview:estimate` after a production build includes the additional calculator at `/expansion.html`.

## Run the catalog

Use the Node version in `.node-version` and npm.

```sh
npm ci
npm run dev
```

The dev server listens on all interfaces. Use a trusted network. Press `/` for commands, `?` for help, or type `/run immich` to see that build. Tints and bookmarks are stored on the current device.

For a production preview, run `npm run build` and then `npm run preview` on port 4317. Optionally run `npm run preview:estimate` between those commands to copy the private comparison into the local build at `/estimate.html`. A normal build omits it.

## Run the applications

The [Compose project](compose.yaml) uses Linux amd64 images. Allow space for Docker layers, data and model downloads. Run one profile at a time on smaller hosts. The first start may require downloads and database migrations.

| Profile | Local URL | What is included | Local verification |
| --- | --- | --- | --- |
| `gnm` | http://localhost:14324 | [Google GNM](https://github.com/google/GNM) built from pinned Python source, a FastAPI adapter and a Three.js viewer | Generated a mesh, changed its expression and reconstructed a face from an upstream sample |
| `voice` | http://localhost:14323 | [VoiceStudio](https://github.com/debpalash/VoiceStudio) v0.6.1 CPU web application | Connected to the backend and reached model setup. No model terms accepted or speech generated |
| `immich` | http://localhost:14321 | [Immich](https://github.com/immich-app/immich) v4.0.0, machine learning, VectorChord Postgres and Redis | Services healthy, welcome page loaded |
| `twenty` | http://localhost:14322 | [Twenty](https://github.com/twentyhq/twenty) v2.74.0 server, worker, Postgres and Redis | Migrations completed, worker running and sign-in page loaded |

VoiceStudio, Immich and Twenty use official release images pinned by digest. Each Dockerfile builds the local access gateway and packages the corresponding application. Upstream code, data and models retain their respective licenses.

```sh
# Run once per checkout. Keep this file private and retain it with the local volumes.
npm run local:env
docker compose --env-file .env.local --profile gnm up -d --build
docker compose --env-file .env.local --profile gnm ps
docker compose --env-file .env.local --profile gnm stop
```

Substitute any profile from the table. Use the exact localhost URLs above. A browser with secure cookie support on localhost is required. Enter the local `ARCADE_ACCESS` value from `.env.local` at the access code screen. VoiceStudio also requests the local `OMNIVOICE_API_KEY` as its backend credential. Keep credentials out of the catalog, URLs and screenshots.

The gateway checks readiness at `/_arcade/health` and invalidates its one-hour access session at `/_arcade/logout`. Native app authentication remains separate. Local cookies are scoped to a hostname across ports, so use a separate browser context for each simultaneous app. Stopping the containers preserves named volumes. These shared installations are for trusted testers with disposable sample data. The first operator must finish account setup privately before sharing the access code.

![Interactive GNM head generated locally](docs/gnm.png)

## Verify changes

```sh
npm test
npm run check
npm run build
npm run test:e2e
npm ci --prefix pilot
npm test --prefix pilot
npm run check:render
```

Browser tests use locally installed Chrome. The Blueprint check downloads the public Render schema and estimates compute and disk costs at the rates in the script. It cannot verify account quotas or deployment behavior.

To run the application smoke tests as well, start all profiles on a host with sufficient resources, wait for each health endpoint to return HTTP 200, then run the tests and stop the services.

```sh
docker compose --env-file .env.local --profile "*" up -d --build
npm run smoke
docker compose --env-file .env.local --profile "*" stop
```

## Add or update a project

1. Review the upstream source and license, pin a full commit, and build a local profile. Check data isolation and resource use with sample data.
2. Add a record to [projects.json](src/data/projects.json) and optional local artwork under `public/covers/`. Use a category from [categories.json](src/data/categories.json). The catalog validates IDs, revisions, categories and URLs at build time. Filters and counts come from the data files.
3. Test startup, native login and a representative action. Record operating costs, initialization steps and any required model permissions. Keep the optional `launch` field absent while the build is pending.
4. After deployment and access checks, set `launch` to the HTTPS address of your own approved installation or session entry page. Never embed a signed visitor URL in a static file. Rebuild the catalog to enable Play.

To list a repository without a trial, add one line to [listings.json](src/data/listings.json) with its category and origin, then run `npm run refresh:listings -- --only <id>` to fill in the commit, version and star count.

## Hosting

The [root Blueprint](render.yaml) builds only the static site. Each `deploy/<profile>/render.yaml` separately describes a persistent preview. Creating a paid Blueprint starts billable services even with automatic deployments disabled. Review the [costs and launch plan](docs/hosting.md) before provisioning. Finish operator setup and review license terms before sharing a preview.

The [Daytona pilot runbook](docs/gnm-pilot.md) explains the two Render services, required credentials, session limits, activation and cleanup. Run `npm run test:render` to check the deployed catalog in Chrome. Those tests never start a sandbox.
