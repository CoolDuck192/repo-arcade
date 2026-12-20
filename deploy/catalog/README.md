# Expansion profiles

The [budget](../../docs/expansion.md) and [per-app CSV](../../docs/expansion.csv) cover the 134 additional projects listed by [PikaPods](https://www.pikapods.com/apps) on 20 December 2026. Immich and Twenty have separate, existing pilots. No PikaPods credentials or services are involved.

These are **disabled configuration drafts**. They are excluded from the production catalog and the Daytona launcher allowlist. The ten first-batch flags only select a calculator preset. An app needs separate authorization for spend and a verified trial before rollout.

## Inspect offline

Run the following from the repository root with the pinned Node version and Docker Compose v2.

```sh
npm run check:expansion
node deploy/catalog/plan.mjs actual
npm run expansion
```

The second command prints the selected draft as a Compose document. It contains placeholders for disposable secrets. No command above builds images, launches services, contacts Render or changes a Daytona account. The check runs Compose configuration validation without environment substitution for every ID. It also checks source and image pins, private port bindings, duplicate records, separation from live projects and the estimate.

The optional `npm run compare:catalog` contacts the public listing and compares the app IDs with the private drafts and existing catalog. Review differences manually. It neither imports nor runs any code from that page.

## What is pinned

[apps.json](apps.json) contains proposed Linux amd64 recipes. The sources were resolved from repository metadata and Git references. The GitHub project names reflect canonical redirects. Other sources include Codeberg, GitLab and the [PocketBase release](https://ganigeorgiev.com/pocketbase/pocketbase). PocketBase uses the SHA-256 of the official Linux release zip. For Haven the git revision selects the upstream Dockerfile. Moodle and SuiteCRM use a proposed PHP build with checkout by full revision. The other 130 profiles carry manifest digests from public registries including Docker Hub and GHCR. A few images are maintained by third parties. Verify provenance and redistribution terms separately. The license field is repository metadata or a review flag.

[services.json](services.json) contains proposed database, cache, search, mail testing, browser and app-specific support images. A draft includes service environment mappings where available. The output uses a loopback-only app port and an internal Docker network. The 10 GiB disk and CPU and memory in the planning extension apply to the intended entire sandbox. Compose validation does not reserve those resources or enforce a budget.

## Work still required before public access

- Test build and startup for each application. Confirm the port, base URL, health check, migrations, first-user setup, required secrets, image compatibility and database state. Local loopback plans must be adapted to a private preview origin.
- Complete app-specific companion services. Worker processes, initial database or replica set configuration, inbound mail, connectors, AI models and media libraries are among the items needing separate setup. The draft review list and service identifiers flag those dependencies. External feeds, identity and provider integrations cannot be assumed to work with blocked egress.
- Select an appropriate Daytona packaging approach. A Compose file with multiple services is not directly usable as a Daytona container snapshot. Current Immich and Twenty pilots package local dependencies together. Validate runtime support, account limits and actual storage sizes before provisioning more.
- Check licenses, source provenance, network access and data isolation. Give each trial a fresh database, random credentials and fictional data. Verify one real browser action, tab-close deletion, the provider deadline and failure cleanup. Apply persistent per-user and global spending limits before raising the existing traffic cap.

Keep private drafts separate from [live projects](../../src/data/projects.json) and [launcher configuration](../../pilot/config.mjs). The calculator only reads saved plans and has no control over deployment.
