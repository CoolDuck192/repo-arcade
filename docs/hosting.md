# Hosting decision

All prices are estimates in USD at the published rates checked on December 20, 2026. The [calculator](costs.html) works as a standalone local HTML file. Download it to model different visitor counts, billed minutes and credits. The production catalog build excludes the calculator.

**Current pilot** — A Render static site and a Free Node service host the [catalog and GNM launcher](gnm-pilot.md). A reusable Daytona snapshot provides the GNM environment. A 4 vCPU, 8 GiB, 10 GiB disk session costs about $0.083 for 15 billed minutes, plus any snapshot, networking or overage costs. The Free launcher may sleep after 15 minutes without traffic. The $7 paid launcher in the comparison below is an optional upgrade. None of the persistent installations below have been provisioned.

## Option A — persistent installations on Render

Each row corresponds to one independent Blueprint. The estimates assume a single running instance of each service for the entire month, CPU inference, no autoscaling and the disk sizes shown. This is a low-traffic preview configuration. The storage and memory assumptions need confirmation under load.

| Application | Services | Monthly compute | Monthly storage | Total |
| --- | --- | ---: | ---: | ---: |
| Catalog | Static site | $0 | $0 | $0 |
| GNM | 2 vCPU, 8 GB | $135 | 5 GB × $0.25 | $136.25 |
| VoiceStudio | 4 vCPU, 16 GB | $225 | 20 GB × $0.25 | $230.00 |
| Immich | Server, machine learning, VectorChord Postgres each 1 vCPU and 2 GB, plus 256 MB Key Value | 3 × $25 + $10 | 10 GB library + 5 GB models + 10 GB database at $0.25/GB | $91.25 |
| Twenty | 2 vCPU and 4 GB for server and worker, 1 GB managed Postgres, 256 MB Key Value | $85 + $19 + $10 | 5 GB × $0.25 plus 5 GB Postgres × $0.30 | $116.75 |
| **Total** | | **$559** | **$15.25** | **$574.25** |

The [Render price sheet](https://render.com/pricing.md) is the rate source. The workspace plan, additional build minutes, network overages, taxes, backups outside Render, extra storage, third-party API calls and model licenses are outside this estimate. Credits and eligibility have not been verified. Run `npm run check:render` to validate the Blueprints against the published JSON Schema and recalculate the total with the rates in the script.

These deployments are suitable for trusted evaluators. Each installation has a shared filesystem and database or model directory. An access code gate protects initial access and keeps visitors from claiming the initial administrator account during setup. It does not provide a fresh environment per visitor. Keep admin capabilities private. Public self-service trials should use isolated sessions.

## Option B — Render catalog and launch API with a disposable Daytona VM

This is the design and estimate for expanding the pilot to all four applications. The current Daytona organization had no available Linux VM runners in the US region and no access to the EU region. The GNM pilot uses an ephemeral Linux container and native Python dependencies. A full VM is a different isolation boundary. Recheck region support before testing Docker workloads. The Compose profiles in the repository provide the application workloads. Run only the requested profile in each VM.

1. Create a clean Linux VM snapshot for each project with the approved image versions, Compose, and any permitted cached weights. Build images in advance. Daytona Linux VM snapshots must start from an existing image or sandbox. Test Docker support inside the target VM. See [Daytona snapshots](https://www.daytona.io/docs/en/snapshots/).
2. Remove credentials, development files, existing customer data and previous session state before saving any snapshot. Avoid redistributing weights without applicable rights. Initialize fresh secrets per session. Use synthetic records and a non-admin test account. A copied database also copies passwords, keys and sessions.
3. A server-side launch API on Render authenticates the visitor, maps a project ID to one allowlisted snapshot, limits active sessions per visitor and across the service, checks the spend cap and handles repeat clicks idempotently. Keep Daytona credentials exclusively on the server.
4. Start a private ephemeral VM. Start one application profile and check readiness. The Compose file binds only to loopback for local tests. Configure the VM to expose just the app gateway through the Daytona preview, with database, queue, terminal and internal application ports kept private. Supply the exact preview origin for Twenty and VoiceStudio. Test cookie and WebSocket behavior. Issue an expiring [signed single-port URL](https://www.daytona.io/docs/en/preview/) after the app is ready.
5. Keep the session page open with a visible countdown and an End Session button. Closing the app tab sends a best-effort signal. Allow a short reconnect period. Explicit end revokes the URL and destroys the VM. Set three minutes of idle time and an 18-minute [wall-clock TTL](https://www.daytona.io/docs/en/sandboxes/#wall-clock-ttl) at creation: up to 8 minutes for startup and 10 for the test. Polling inside the app may reset idle time. A periodic cleanup task should find stale sessions by labels and retry deletion. Verify cleanup even if the browser crashes or the launcher restarts.
6. Measure cold starts and real billing with one private pilot, preferably GNM after caching the head model. Twenty ran migrations on first boot. VoiceStudio needs a model and license decision. Share only synthetic examples until you have verified that guest isolation, cleanup, egress limits, abuse prevention and data retention work.

### Cost model

The model uses [Daytona rates](https://www.daytona.io/pricing) of $0.0504 per vCPU-hour, $0.0162 per GiB-hour for RAM and $0.000108 per GiB-hour above the first 5 GiB of disk. These are provisional Linux configurations with headroom for the guest OS and Docker. Validate availability against [account limits](https://www.daytona.io/docs/en/limits/). Startup, use, idle grace and shutdown count toward billed time.

| Trial | vCPU | RAM GiB | Disk GiB | 15 billed minutes | 250 sessions |
| --- | ---: | ---: | ---: | ---: | ---: |
| GNM | 4 | 12 | 40 | $0.0999 | $24.99 |
| VoiceStudio | 6 | 20 | 60 | $0.1581 | $39.52 |
| Immich | 4 | 12 | 40 | $0.0999 | $24.99 |
| Twenty | 4 | 8 | 20 | $0.0832 | $20.80 |

1,000 equally divided sessions at 15 billed minutes come to **$110.30 for Daytona plus $7 for one small Render launcher**, or **$117.30/month**. At 30 billed minutes the same traffic costs about $227.59. Add snapshot storage and any extra networking, failed launches, database or monitoring services. [Stopped VMs still incur disk charges and saved snapshots can incur storage charges](https://www.daytona.io/docs/en/billing/). Delete guest VMs automatically. A full always-on Render stack plus a full Daytona VM for every user would pay for both sets of application resources.

At these rates the rough gross cost crossover is 5,143 sessions per month with the same mix and 15-minute duration. The always-on installation has a different privacy and concurrency model. For a workspace with enough eligible Render credits to cover $574.25, Render could have zero incremental cash cost for the modeled services, while the Daytona portion remains a separate expense. Verify the actual balance and expiry before approving either option.
