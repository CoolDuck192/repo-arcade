# Web4 · Proof of Humanity

[Start a private trial](https://repo-arcade-play.onrender.com/try/proof-of-humanity) and open the app in a regular desktop browser. The first search prompts for eight taps. Try a historical search, enter spacejam.com and select 2000 in Old web, or write a short original post. Keep the launcher tab open. Automated browsers and declared agents are refused.

## Scope and data

This runs the [Web4 beta](https://github.com/soflomart/proof-of-humanity/tree/94ed202b7b518b77e178481900e6085fc6f6d987/apps/site) on a private Daytona instance. The CLI, federation and other protocol experiments are outside this browser build. The feed starts empty. A successful submission is visible only within the trial. The Node process holds the posts, session signing key and archive cache in memory. Closing the trial requests deletion of the sandbox. The three-minute absence timeout and 30-minute maximum apply.

Only this app requests a [Daytona domain allowlist](https://www.daytona.io/docs/en/network-limits/). Its server can access the Internet Archive, English Wikipedia, Hacker News via Algolia and Stack Exchange. The browser also uses Stack Exchange directly, loads fonts and images, and opens archived pages from other sites. Searches and addresses can reach those providers. The verification and writing checks use timing data. Use non-sensitive search terms and sample writing. Some archived sites may have missing resources or disallow embedded viewing.

## Source and deployment

`upstream/` contains the unmodified beta HTML, robots rules, response header reference, seven Pages Functions, middleware, shared library, [license](upstream/LICENSE) and [notice](upstream/NOTICE) from [94ed202](https://github.com/soflomart/proof-of-humanity/tree/94ed202b7b518b77e178481900e6085fc6f6d987). The launcher uploads the runtime files from this reviewed list. No npm install, public beta credentials, Cloudflare account or new persistent storage is required.

`adapter.mjs` implements the KV and cache calls used by the beta. It serves the original interface with trial-specific copy, tab-scoped storage and script handlers compatible with a restrictive content security policy. `server.mjs` connects Node HTTP requests to the original middleware and route handlers. It accepts JSON submissions up to 512 KiB. `hosts.mjs` defines the same four domains for the application and the sandbox.

For upgrades, review the source and license, refresh the pinned files, and update the revision and version in the catalog. Check for new routes, bindings and destinations. Run `npm test --prefix pilot` and the catalog checks. Append `@proof-of-humanity` to the [optional release check](../../docs/gnm-pilot.md#optional-release-check) for one billable check of startup, private preview, agent rejection, session requirement and deletion. Test the interactive human check and publication manually with disposable text.
