# GNM pilot

![GNM running in a disposable Daytona session](gnm-pilot.png)

## Services and activation

The [public site](https://repo-arcade.onrender.com) deploys the default Astro build from the private main branch. The [launcher](https://repo-arcade-play.onrender.com/try/gnm) is an independent Free Node web service. Both use manual deploys. The existing services were created directly in Render. Importing a Blueprint can create duplicate resources.

The launcher uses `npm ci --prefix pilot --ignore-scripts --omit=dev` for the build, `node pilot/server.mjs` for startup and `/healthz` for health checks. The Render web service supplies its external URL and port. Configure the following on the [launcher Environment page](https://dashboard.render.com/web/srv-dcjitvt6e07s73d55gng/env). Keep the static site free of secrets.

- `DAYTONA_API_KEY` should be a dedicated [Daytona key](https://app.daytona.io/dashboard/keys) for the organization holding the snapshot. Select only `write:sandboxes` and `delete:sandboxes`. Prefer a separate organization for an eventual public launch. [Daytona permissions](https://www.daytona.io/docs/en/api-keys/) describe organization-wide access.
- `ARCADE_INVITE` should be a random value of at least 24 characters. Generate it in Render. Share only the invite with trusted testers.
- `ARCADE_TEMP_INVITE` optionally accepts one extra invite until a fixed deadline. Store the expiration in Unix milliseconds, a colon, and the lowercase SHA-256 hex digest of a high-entropy random code of at least 24 characters. The server checks expiration on every start, including after restarts. Remove this variable and deploy to revoke the temporary code early. It uses the same session and launch limits as the shared invite. Existing sessions keep their normal deadlines.
- `ARCADE_TRIAL_LIMIT` is optional. It defaults to 20 starts per server process, with a range of 1 to 20. Restarts, deploys and [free service sleep](https://render.com/docs/free) reset it. This is a testing limit. It cannot enforce a monthly spend cap.

Save and deploy. The launcher checks access to the configured snapshot on startup. The [health endpoint](https://repo-arcade-play.onrender.com/healthz) returns a boolean flag named `configured`. If it is false, check the two values and the active snapshot, then restart the launcher. Reopen GNM Details to check for a Run button. A fresh trial verifies create and delete privileges. Opening Details or loading the entry page alone costs no sandbox time.

## Lifecycle

1. Start session checks the invite, session budget, request origin and active trial labels. Keep one launcher instance for the pilot. The server accepts one active session and uses the pinned snapshot in [config.mjs](../pilot/config.mjs). A cross-instance lock and durable quotas are necessary for horizontal scaling.
2. Daytona starts a private Linux container with 4 CPUs, 8 GiB RAM, 10 GiB disk, outbound network blocked, ephemeral deletion enabled, and a [30-minute deadline](https://www.daytona.io/docs/en/sandboxes/#wall-clock-ttl). The US region did not have Linux VM runners. This pilot requires no nested Docker daemon.
3. The API waits for a successful mesh request and keeps a signed port-8000 preview URL server-side. The browser receives access to just the viewer routes through an HTTP-only cookie. Use synthetic samples. Do not upload sensitive material.
4. End session and browser page exit both request deletion. Exit notifications can fail. A visible tab sends heartbeats. Three minutes away trigger idle cleanup, and the provider deadline remains in force. The API retries temporary deletion conflicts. A service restart can interrupt a trial. An abandoned sandbox retains the provider expiry.
5. After tests, inspect [Daytona](https://app.daytona.io/) for remaining resources with labels `app=repo-arcade`, `project=gnm`, `role=trial`. Keep the active snapshot for future starts. Snapshot storage can remain billable. Do not include user trials in snapshots.

## Optional release check

Ordinary deploys and health checks do not start a sandbox. An operator can verify a specific launcher revision on Render by setting `ARCADE_VERIFY_RELEASE` to the full Git SHA, an `@` and a Unix timestamp in milliseconds up to 180 seconds ahead. This is a short window to start the check. Set the variable back to `off` after the deployment starts. A service restart within the window with the flag still enabled can start another check. Run checks with no other trials in progress.

The default check uses one billable Fider trial with a local database. It calls the invite, status, open and end routes over the internal loopback interface and verifies the signed application response. Appending `@argus` to the flag selects a Windows trial instead. It checks the invite, window, screen image, pointer and teardown. Look for `fider release check` or `argus release check` in the Render app log and confirm the sandbox is deleted in Daytona. Keep all credentials out of the release flag.

## Rebuild and verify

The deployed snapshot is named `repo-arcade-gnm-90ba15b`. For a new revision, change the pin in `deploy/daytona/prepare.sh`, choose a fresh snapshot name in `pilot/config.mjs`, and update the catalog and Dockerfile together. Use a separate build credential with permissions to create and delete sandboxes. Run `npm ci --prefix pilot` and `npm run snapshot --prefix pilot` in a trusted shell with Daytona credentials. This creates billable resources. The command uses a fresh, time-limited builder, uploads only the named files, installs GNM and Three.js, loads the models, saves the snapshot and removes the builder. Allow several minutes for the snapshot. Inspect its state before retrying a timeout.

The first cold pull exceeded 85 seconds. The client now allows six minutes for creation. Two subsequent browser trials showed the mesh in about 6.5 seconds each from a local launcher. Both changed the expression and returned 17,821 vertices and 35,324 triangles. End session and tab close were each followed by an empty Daytona trial list. These measurements exclude Render cold starts.

`npm run build:pilot` prepares a combined local catalog in `dist-pilot/`. Use the exported app with an explicit local origin on a trusted network for integration tests. The normal public build checks the separate launcher when opening Details. Keep the public catalog deployment independent of the disposable trial service.
