# Additional desktop trials

These five projects use the existing invite, signed preview and session budget. The launcher runs one trial at a time. All five use disposable Daytona guests with outbound networking blocked, a three-minute idle timeout and a 30-minute lifetime. No new Render services, permanent volumes, provider accounts or visitor API keys are required. Starts use Daytona compute and image builds can use its build cache.

| Project and upstream source | What runs in the sandbox | Browser check |
|---|---|---|
| [LibreDesk](https://github.com/abhinavxd/libredesk/tree/94f7d1f2f43a192948c7fc49d53fa70aab468b74) | v2.10.0 Linux release with PostgreSQL and Redis. First start creates a fresh database, application key and System password. Mail delivery and external accounts are offline. | Use System in the Email field and the temporary password shown by the launcher. Open My inbox and Settings. |
| [ServerBox](https://github.com/lollipopkit/ServerBox/tree/2ee070c562f9a5e849d324dc38dc4672e1417078/monitor) | Official Monitor v0.5.1 Linux agent bound to loopback. A separate read-only gateway exposes the web panel, password login and monitoring reads. Some counters describe the guest environment as reported by Linux, so they can exceed allocated resources. The mobile SSH client is outside this trial. | Sign in with the session password. Check live CPU, memory, network, disk and process charts. Administrative controls in the original UI cannot run commands or open files. |
| [Dozzle](https://github.com/amir20/dozzle/tree/66caf7a814044e206392353e877860ff4474f976) | v11.6.4 from a pinned image. A loopback-only adapter translates live sample process output and resource statistics into the Docker API format. No Docker daemon, host socket, shell or actions. | Open arcade-api, search for warn and switch to image-worker. |
| [Kin](https://github.com/mantrakp04/kin/tree/0d3970fe360132700c7259348124d61093a877bd) | A desktop UI calls the original Convex functions through convex-test in memory. The build includes the schema, seed data, feed, contacts, graph plus layout, cities, RSVPs and reminders. The adapter dates sample events relative to launch. It removes background card generation and exposes no AI, real messaging, sync, payment or purchase endpoint. | RSVP, search for a person, add a reminder, snooze it, reload, mark it done, and explore graph and cities. |
| [Live2D Forge](https://github.com/pengx17/live2d-forge/tree/883716b7521181cef51e134b46c9504890f5d580) | The original workflow guide and WebGPU stage with Celeste, scene maps and two recorded voice clips. A local server disables camera, microphone and live voice integrations. The desktop authoring tools are separate. | Use desktop Chrome with WebGPU. Change Scene, try a voice clip and select More to blink. Software WebGPU can be slow. |

## Updating a trial

Keep the project ID, repository, revision and launcher copy in sync in `src/data/projects.json`, `pilot/ui/trial.js` and `pilot/extras.mjs`. For LibreDesk and ServerBox, set the GitHub release size and SHA-256 from the reviewed release metadata. The launcher validates both before upload. Dozzle and LibreDesk use Dockerfiles in this folder. Check an updated image digest against the release and test the native screens before enabling it.

Kin and Forge run from committed build outputs so starting a trial needs no package downloads. Rebuild from clean checkouts of the linked revisions. From the repository root run the following commands, substituting the checkout directories.

```sh
npm ci --prefix deploy/kin --ignore-scripts
npm run build --prefix deploy/kin -- /path/to/kin
npm run pack-stage --prefix deploy/forge -- /path/to/live2d-forge
npm test --prefix pilot
npm test
npm run check
npm run build
npm run test:e2e
```

`deploy/kin/build.mjs` pins the source and bundles the selected functions into `kin.mjs`. Keep the upstream license with it. `deploy/forge/pack.mjs` packs only the tracked web files and license, plus the three checksum-pinned assets excluded from upstream Git. The optional second argument is a local asset directory. The resulting `forge.tar.gz` is uploaded to each new Forge sandbox. It is never served by the public catalog.

During a release, use the normal invite flow and check that a newly created trial is deleted after closing it. The existing one-shot release flag also accepts `serverbox` for a single revision during the existing three-minute window. Ordinary deploys and health checks start no trials.
