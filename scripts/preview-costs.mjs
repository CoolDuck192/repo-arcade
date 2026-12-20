import {copyFileSync} from "node:fs"
// Optional local companion, excluded from a normal production build.
copyFileSync("docs/costs.html","dist/estimate.html")
copyFileSync("docs/expansion.html","dist/expansion.html")
