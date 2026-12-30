# GNM pilot

![GNM running in a disposable Daytona session](gnm-pilot.png)

## Services and activation

The [public site](https://repo-arcade.onrender.com) deploys the default Astro build from the main branch. The [launcher](https://repo-arcade-play.onrender.com/try/gnm) is an independent Free Node web service. Both use manual deploys. The existing services were created directly in Render. Importing a Blueprint can create duplicate resources.

The launcher uses `npm ci --prefix pilot --ignore-scripts --omit=dev` for the build, `node pilot/server.mjs` for startup and `/healthz` for health checks. The Render web service supplies its external URL and port. Configure the following on the launcher's Environment page in Render. Keep the static site free of secrets.

- `DAYTONA_API_KEY` should be a dedicated [Daytona key](https://app.daytona.io/dashboard/keys) for the organization holding the snapshot. Select only `write:sandboxes` and `delete:sandboxes`. Prefer a separate organization for an eventual public launch. [Daytona permissions](https://www.daytona.io/docs/en/api-keys/) describe organization-wide access.
- No invite is needed: trials are open to every visitor. Earlier versions read `ARCADE_INVITE` and `ARCADE_TEMP_INVITE`. Both are ignored now and can be deleted from the environment.
- `ARCADE_TRIAL_LIMIT` is optional. It defaults to 100 starts in any 24 hours, with a range of 1 to 1000. The count is kept in memory, so restarts, deploys and [free service sleep](https://render.com/docs/free) reset it. With one trial at a time and a 10-minute test it bounds a day's usage. It cannot enforce a monthly spend cap.

Save and deploy. The launcher checks access to the configured snapshot on startup. The [health endpoint](https://repo-arcade-play.onrender.com/healthz) returns a boolean flag named `configured`. If it is false, check the key and the active snapshot, then restart the launcher. Reopen GNM Details to check for a Run button. A fresh trial verifies create and delete privileges. Opening Details or loading the entry page alone costs no sandbox time.

## Lifecycle

1. Start session checks the launch budget and the request origin. Before creating a machine the launcher deletes any trial machine that a crash or restart left behind. It does the same once at startup. Keep one launcher instance for the pilot. The server accepts one active session and uses the pinned snapshot in [config.mjs](../pilot/config.mjs). A cross-instance lock and durable quotas are necessary for horizontal scaling.
2. Daytona starts a private Linux container with 4 CPUs, 8 GiB RAM, 10 GiB disk, outbound network blocked, ephemeral deletion enabled, and an [18-minute deadline](https://www.daytona.io/docs/en/sandboxes/#wall-clock-ttl) counted from creation: up to 8 minutes for startup and 10 for the test. When the app is ready the launcher starts its own 10-minute clock and moves the provider's deadline to one minute after it, never later than before. The US region did not have Linux VM runners. This pilot requires no nested Docker daemon.
3. The API waits for a successful mesh request and keeps a signed port-8000 preview URL server-side. The browser receives access to just the viewer routes through an HTTP-only cookie. Use synthetic samples. Do not upload sensitive material.
4. Four things delete the machine: End session, closing or leaving the launcher tab, closing the app tab, and the end of the 10 minutes. A closed tab sends a goodbye request. If the browser cannot send it, the missing heartbeats trigger idle cleanup after three minutes. The launcher itself ends the session at the deadline, whatever the browser does. The API retries temporary deletion conflicts. A service restart can interrupt a trial; the restarted launcher deletes the machine it finds, and the provider's deadline remains in force throughout. An app that the browser isolates in its own tab (marked `isolated` in releases.json) cannot report that its tab was closed, so its machine stays until the launcher tab closes, End session or the deadline.
5. After tests, inspect [Daytona](https://app.daytona.io/) for remaining resources with labels `app=repo-arcade`, `project=gnm`, `role=trial`. Keep the active snapshot for future starts. Snapshot storage can remain billable. Do not include user trials in snapshots.

## Optional release check

Ordinary deploys and health checks do not start a sandbox. An operator can verify a specific launcher revision on Render by setting `ARCADE_VERIFY_RELEASE` to the full Git SHA, an `@` and a Unix timestamp in milliseconds up to 180 seconds ahead. This is a short window to start the check. Set the variable back to `off` after the deployment starts. A service restart within the window with the flag still enabled can start another check. Run checks with no other trials in progress.

The default check uses one billable Fider trial with a local database. It calls the start, status, open and end routes over the internal loopback interface and verifies the signed application response. Appending `@argus` to the flag selects a Windows trial instead. It checks the start, window, screen image, pointer and teardown. Look for `fider release check` or `argus release check` in the Render app log and confirm the sandbox is deleted in Daytona. Keep all credentials out of the release flag.

## Rebuild and verify

The deployed snapshot is named `repo-arcade-gnm-90ba15b`. For a new revision, change the pin in `deploy/daytona/prepare.sh`, choose a fresh snapshot name in `pilot/config.mjs`, and update the catalog and Dockerfile together. Use a separate build credential with permissions to create and delete sandboxes. Run `npm ci --prefix pilot` and `npm run snapshot --prefix pilot` in a trusted shell with Daytona credentials. This creates billable resources. The command uses a fresh, time-limited builder, uploads only the named files, installs GNM and Three.js, loads the models, saves the snapshot and removes the builder. Allow several minutes for the snapshot. Inspect its state before retrying a timeout.

The first cold pull exceeded 85 seconds. The client now allows six minutes for creation. Two subsequent browser trials showed the mesh in about 6.5 seconds each from a local launcher. Both changed the expression and returned 17,821 vertices and 35,324 triangles. End session and tab close were each followed by an empty Daytona trial list. These measurements exclude Render cold starts.

`npm run build:pilot` prepares a combined local catalog in `dist-pilot/`. Use the exported app with an explicit local origin on a trusted network for integration tests. The normal public build checks the separate launcher when opening Details. Keep the public catalog deployment independent of the disposable trial service.
