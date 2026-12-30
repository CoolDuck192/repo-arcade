// Refresh the source-only listings and the star counts from GitHub.
//
//   node scripts/refresh-listings.mjs [--dry-run] [--only id,id]
//
// For every entry in src/data/listings.json this re-reads the default-branch
// commit, the latest release and the star count, then rewrites listings.json
// and stars.json. Pinned trial builds (projects.json and apps.json) keep their
// revision and version: only their star count is read.
//
// It calls the GitHub GraphQL API through GITHUB_TOKEN when that is set, and
// through the signed-in `gh` command otherwise. An entry that cannot be reached
// is reported and left as it is. It is never removed.
// GITHUB_GRAPHQL_URL, as GitHub Actions sets it, replaces the public address.
import {readFileSync, writeFileSync} from "node:fs"
import {execFile} from "node:child_process"
import {fileURLToPath} from "node:url"

const root = new URL("../", import.meta.url)
const paths = {
  listings: new URL("src/data/listings.json", root),
  stars: new URL("src/data/stars.json", root),
  core: new URL("src/data/projects.json", root),
  apps: new URL("deploy/catalog/apps.json", root),
}
const fields = ["id", "name", "summary", "category", "language", "repository", "revision", "version", "origin"]
const batchSize = 40

const read = url => JSON.parse(readFileSync(url, "utf8"))
const onGitHub = p => !p.host || p.host === "github.com"
const validName = repository => /^[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(repository)

/** One listing per line, in a fixed key order, so a refresh gives a small diff. */
export function formatListings(listings) {
  const lines = listings.map(p => {
    const known = Object.fromEntries(fields.filter(key => p[key] !== undefined).map(key => [key, p[key]]))
    const extra = Object.fromEntries(Object.entries(p).filter(([key]) => !fields.includes(key)))
    return "  " + JSON.stringify({...known, ...extra})
  })
  return "[\n" + lines.join(",\n") + (lines.length ? "\n" : "") + "]\n"
}

export function formatStars(stars) {
  const sorted = Object.keys(stars).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()) || (a < b ? -1 : 1))
  return JSON.stringify(Object.fromEntries(sorted.map(key => [key, stars[key]])), null, 2) + "\n"
}

/** The version shown for a listing: the latest release, or the branch and short commit. */
export function versionLabel(release, branch, sha) {
  return release || branch + " · " + sha.slice(0, 7)
}

function buildQuery(repositories) {
  const parts = repositories.map((repository, i) => {
    const [owner, name] = repository.split("/")
    return "r" + i + ": repository(owner: " + JSON.stringify(owner) + ", name: " + JSON.stringify(name) + ") {" +
      " nameWithOwner stargazerCount defaultBranchRef { name target { oid } } latestRelease { tagName } }"
  })
  return "query {\n" + parts.join("\n") + "\n}"
}

async function graphql(query) {
  const token = process.env.GITHUB_TOKEN
  if (token) {
    const response = await fetch(process.env.GITHUB_GRAPHQL_URL || "https://api.github.com/graphql", {
      method: "POST",
      headers: {authorization: "bearer " + token, "content-type": "application/json", "user-agent": "repo-arcade-refresh"},
      body: JSON.stringify({query}),
      signal: AbortSignal.timeout(60000),
    })
    if (!response.ok) throw new Error("GitHub answered HTTP " + response.status)
    return response.json()
  }
  // `gh` exits with an error when one repository in the batch is missing, but
  // it still prints the answer for the others, so read the output either way.
  const output = await new Promise((resolve, reject) => {
    execFile("gh", ["api", "graphql", "-f", "query=" + query], {maxBuffer: 16 * 2 ** 20, timeout: 90000},
      (error, stdout) => stdout && stdout.trim().startsWith("{") ? resolve(stdout)
        : reject(new Error("Could not run `gh api`. Sign in with `gh auth login` or set GITHUB_TOKEN. " + (error?.message ?? ""))))
  })
  return JSON.parse(output)
}

/** Look up repositories in batches. A repository that cannot be read maps to {error}. */
export async function lookup(repositories, send = graphql) {
  const found = new Map()
  for (let start = 0; start < repositories.length; start += batchSize) {
    const batch = repositories.slice(start, start + batchSize)
    let answer
    try {
      answer = await send(buildQuery(batch))
    } catch (error) {
      for (const repository of batch) found.set(repository, {error: error.message})
      continue
    }
    const reasons = new Map((answer.errors ?? []).map(e => [e.path?.[0], e.type || e.message]))
    batch.forEach((repository, i) => {
      const node = answer.data?.["r" + i]
      if (!node) return found.set(repository, {error: reasons.get("r" + i) || answer.message || "no answer"})
      found.set(repository, {
        name: node.nameWithOwner,
        stars: node.stargazerCount,
        branch: node.defaultBranchRef?.name,
        sha: node.defaultBranchRef?.target?.oid,
        release: node.latestRelease?.tagName || "",
      })
    })
  }
  return found
}

/**
 * Apply the answers. Returns the new listings and stars with a line for each
 * change and each skipped entry. Nothing is removed from the listings.
 */
export function apply(listings, pinned, stars, found, only) {
  const wanted = p => !only || only.has(p.id)
  const changes = []
  const skipped = []
  const next = {}
  const catalog = [...listings, ...pinned].filter(onGitHub)
  // Keep the last known count of everything still in the catalog.
  for (const p of catalog) if (Number.isFinite(stars[p.repository])) next[p.repository] = stars[p.repository]
  const starLine = (p, hit) => {
    if (!Number.isInteger(hit.stars)) return ""
    const before = stars[p.repository]
    next[p.repository] = hit.stars
    return before === hit.stars ? "" : "stars " + (before ?? "none") + " -> " + hit.stars
  }
  const refreshed = listings.map(p => {
    if (!wanted(p)) return p
    const hit = found.get(p.repository)
    if (!hit || hit.error || !/^[a-f0-9]{40}$/.test(hit.sha ?? "")) {
      skipped.push(p.id + " (" + p.repository + "): " + (hit?.error || (hit ? "no commit on the default branch" : "not looked up")))
      return p
    }
    const version = versionLabel(hit.release, hit.branch, hit.sha)
    const notes = [
      p.revision !== hit.sha ? "revision " + (p.revision?.slice(0, 7) ?? "none") + " -> " + hit.sha.slice(0, 7) : "",
      p.version !== version ? "version " + (p.version ?? "none") + " -> " + version : "",
      starLine(p, hit),
      hit.name.toLowerCase() !== p.repository.toLowerCase() ? "moved: now at " + hit.name + " (repository name left unchanged)" : "",
    ].filter(Boolean)
    if (notes.length) changes.push(p.id + ": " + notes.join(", "))
    return {...p, revision: hit.sha, version}
  })
  for (const p of pinned.filter(onGitHub).filter(wanted)) {
    const hit = found.get(p.repository)
    if (!hit || hit.error) {
      skipped.push(p.id + " (" + p.repository + "): " + (hit?.error || "not looked up") + " (stars only)")
      continue
    }
    const note = starLine(p, hit)
    if (note) changes.push(p.id + ": " + note)
  }
  return {listings: refreshed, stars: next, changes, skipped}
}

async function main(args) {
  const dryRun = args.includes("--dry-run")
  const onlyAt = args.indexOf("--only")
  const only = onlyAt < 0 ? null : new Set((args[onlyAt + 1] ?? "").split(",").filter(Boolean))
  const listings = read(paths.listings)
  const pinned = [...read(paths.core), ...read(paths.apps)]
  const stars = read(paths.stars)
  const targets = [...listings, ...pinned].filter(onGitHub).filter(p => !only || only.has(p.id))
  const unknown = [...only ?? []].filter(id => !targets.some(p => p.id === id))
  if (unknown.length) throw new Error("No GitHub project in the catalog has the ID " + unknown.join(", "))
  const invalid = targets.filter(p => !validName(p.repository))
  if (invalid.length) throw new Error("Not an owner/name repository: " + invalid.map(p => p.id).join(", "))
  const repositories = [...new Set(targets.map(p => p.repository))]
  console.log("Reading " + repositories.length + " repositories from GitHub" + (process.env.GITHUB_TOKEN ? " with GITHUB_TOKEN" : " through gh"))
  const found = await lookup(repositories)
  if (repositories.length && [...found.values()].every(hit => hit.error)) {
    throw new Error("No repository could be read (" + [...found.values()][0].error + "). Nothing was written.")
  }
  const result = apply(listings, pinned, stars, found, only)
  for (const line of result.changes) console.log("changed  " + line)
  for (const line of result.skipped) console.log("skipped  " + line)
  console.log(result.changes.length + " changed, " + result.skipped.length + " skipped, " +
    (targets.length - result.changes.length - result.skipped.length) + " unchanged")
  if (dryRun) return console.log("Dry run: no file was written")
  writeFileSync(paths.listings, formatListings(result.listings))
  writeFileSync(paths.stars, formatStars(result.stars))
  console.log("Wrote src/data/listings.json (" + result.listings.length + " listings) and src/data/stars.json (" +
    Object.keys(result.stars).length + " star counts)")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
