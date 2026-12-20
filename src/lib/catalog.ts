export type Project = {
  id: string
  name: string
  summary: string
  category: string
  language: string
  repository: string
  host?: string
  pending?: string
  revision: string
  version: string
  launch?: string
  pilot?: string
  cover?: string
  tip?: string
}

export function validateCatalog(entries: Project[]) {
  const ids = new Set<string>()
  for (const p of entries) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id) || ids.has(p.id)) {
      throw new Error("Missing, duplicate or invalid project ID: " + p.id)
    }
    ids.add(p.id)
    for (const key of ["name","summary","category","language","repository","revision","version"] as const) {
      if (typeof p[key] !== "string" || !p[key].trim()) throw new Error(p.id + " needs " + key)
    }
    const vendor=p.host==="ganigeorgiev.com" && p.id==="pocketbase" && p.repository==="pocketbase/pocketbase"
    if ((!vendor && !["github.com","codeberg.org","gitlab.com"].includes(p.host??"github.com")) ||
        !/^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(p.repository) || /\/(\.\.?$)/.test(p.repository) ||
        !(vendor?/^[a-f0-9]{64}$/:/^[a-f0-9]{40}$/).test(p.revision)) {
      throw new Error("Expected a GitHub or supported source repository and revision for " + p.id)
    }
    for (const address of [p.launch,p.pilot]) {
      if(address === undefined) continue
      const dest = new URL(address)
      if (dest.protocol !== "https:" || dest.username || dest.password || dest.search || dest.hash) {
        throw new Error("Expected an HTTPS deployment without credentials for " + p.id)
      }
    }
    if (p.cover && !/^\/covers\/[\w-]+\.(svg|png|webp)$/.test(p.cover)) {
      throw new Error("Expected local cover art for " + p.id)
    }
  }
  return entries
}

export const themes = ["Phosphor", "Amber", "Ice"] as const
export const pageSize=16
export function repository(p:Project){return "https://"+(p.host??"github.com")+"/"+p.repository}
export function source(p:Project){
  if(p.host==="ganigeorgiev.com")return repository(p)
  const prefix=p.host==="codeberg.org"?"/src/commit/":p.host==="gitlab.com"?"/-/tree/":"/tree/"
  return repository(p)+prefix+p.revision
}
export function forge(p:Project){return !p.host||p.host==="github.com"?"GitHub":p.host}
export type Theme = (typeof themes)[number]

export function matchProjects(projects: Project[], query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/)
  return projects.filter(p => {
    const text = [p.id, p.name, p.summary, p.category, p.repository, p.language].join(" ").toLowerCase()
    return terms.every(term => text.includes(term))
  })
}

export function parseCommand(raw: string) {
  const [cmd, ...args] = raw.trim().replace(/^\/?/, "").toLowerCase().split(/\s+/)
  const rest = args.join(" ")
  if (cmd === "run" || cmd === "open") return {action: "run", value: rest} as const
  if (cmd === "search" || cmd === "find") return {action: "search", value: rest} as const
  if (cmd === "theme") return {action: "theme", value: rest} as const
  if (cmd === "ls" || cmd === "explore" || cmd === "clear") return {action: "explore", value: ""} as const
  if (cmd === "help" || cmd === "?") return {action: "help", value: ""} as const
  if (cmd === "saved" || cmd === "random") return {action: cmd, value: ""} as const
  return {action: "search", value: raw.trim()} as const
}
