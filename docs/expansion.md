# Repo Arcade expansion budget

**Original planning estimate · 20 December 2026 · USD before credits and taxes**

The [PikaPods list](https://www.pikapods.com/apps) contains 136 apps. Immich and Twenty already have trials. This budget covers only the other 134. The current rollout uses on-demand app images and shared dependency snapshots. The calculator models retaining an image per app. Use the [trial list](../deploy/catalog/releases.json) for availability and the provider dashboard for actual charges.

At **1,000 total sessions a month**, averaging **15 billed minutes** each, the proposed ten-app pilot is **$22.41 per month**. The complete expansion is **$56.18 per month**. Allow **$22.83** and **$65.57** respectively for the first month, including one 30-minute compute allowance per app for preparation and testing.

[Download the interactive calculator](expansion.html) and open it in a desktop browser, or [view the per-app cost table](expansion.csv). Changing the calculator has no deployment effect.

## Traffic scenarios

The two groups receive the same total number of visits. These are additional sessions, spread equally across selected apps. The first row assumes retained snapshots with no traffic. Keeping the profiles disabled without creating any snapshots costs $0.

| Monthly sessions | 10 apps · 15 min | 134 apps · 15 min | 134 apps · 30 min |
| ---: | ---: | ---: | ---: |
| 0 | $1.58 | $21.13 | $21.13 |
| 100 | $3.66 | $24.63 | $28.14 |
| 250 | $6.79 | $29.89 | $38.65 |
| 1,000 | $22.41 | $56.18 | $91.22 |
| 10,000 | $209.93 | $371.60 | $722.07 |

## What the estimate includes

- **Render** uses the same static site and launcher. Additional base compute is $0 within the current allowances. An optional $7 Starter launcher brings the 1,000-session case for 134 apps to $63.18 per month. Outbound bandwidth beyond the workspace allowance adds $0.15 per GB. Check [Render pricing](https://render.com/pricing) and the shared [Free instance allowance](https://render.com/docs/free). Existing Render credits do not reduce a separate Daytona invoice.
- **Daytona compute** is $35.05 for 250 running hours in the full scenario. The modeled mix is 60 small sandboxes with 1 vCPU and 2 GiB RAM, 65 medium with 2 and 4, and 9 large with 4 and 8. Each includes a 10 GiB disk. At the published [Daytona vCPU rates](https://www.daytona.io/pricing), the model uses $0.0504 per vCPU-hour, $0.0162 per GiB-hour of RAM and $0.000108 per GiB-hour of disk above 5 GiB. The mean is $0.14019 per running hour. Billed minutes include startup and cleanup. Actual hardware, plan, region, warmup and traffic mix can change the bill.
- **Stored images** contribute $21.13 monthly. This allows 2 GiB per app for 730 hours at the published [image and snapshot rate](https://www.daytona.com/pricing) of $0.000108 per GiB-hour. Registry data totals 33.21 GiB of compressed layers across 130 primary images. The four source builds, database layers, unpacking and runtime dependencies may change storage. This allowance does not reflect current image cache sizes. At 1 to 5 GiB per app the storage line alone ranges from $10.56 to $52.82 a month. [Snapshot charges can continue after a session is deleted](https://www.daytona.io/docs/en/billing/).
- **One-time compute** of $9.39 provides 30 minutes for each of the 134 apps on its proposed tier. This excludes engineering time, repeated builds, external APIs, separate data stores, paid licenses, model downloads and GPUs. The budget includes no ElevenLabs usage, fees for the original four trials, new workspace subscription or assumed provider credits.

## Operational limits

The current service is open to everyone, accepts one simultaneous trial and defaults to 100 starts in 24 hours. The traffic scenarios model a future rollout. Reaching them requires deliberate changes to quotas. At 1,000 sessions of 15 minutes the average is 0.34 concurrent sessions. At 10,000 it is 3.42. Four slots would be the mathematical minimum even with perfectly even traffic. Real demand peaks require more. Before expanding, add durable quotas, a concurrency limit, cross-instance locking and a cost cutoff. Their costs depend on the implementation.

## Proposed first ten

Actual Budget, ByteStash, Excalidraw, flatnotes, HomeBox, Linkding, Memos, MicroBin, NoteDiscovery, OpenTodo.

These have comparatively small resource requirements. Use fictional data and check first-run setup, an in-app action, session expiry and deletion individually. A public source link does not establish hosting permissions. 27 license records carry the manual review label. The trials were reviewed for free, personal, noncommercial, invite-only use. Opening them to everyone is a change of use, so recheck the hosting terms of each project, starting with the ones that carry the manual review label. No project moves from configuration to live trial automatically.

## Configuration status

[Private app profiles](../deploy/catalog/apps.json) contain the upstream repository, source reference, proposed port, runtime dependencies, resource tier and a pinned Linux image or source build. Registry identity, version tags and repository commits are separate evidence. A matching tag does not prove a binary was built from a particular commit. Some refs identify the upstream revision examined for configuration. The PocketBase entry uses the vendor release archive checksum. The other [four existing apps](../src/data/projects.json) remain separate.

Rebuild the private report with `npm run expansion`. Run `npm run check:expansion` for the offline configuration and pricing checks. The report is excluded from the public catalog build.
