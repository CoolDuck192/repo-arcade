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
  /** Set at build time from categories.json. */
  group?: string
  /** A catalog entry with source links only. It has no trial build. */
  listing?: boolean
  /** Where a listing was found, for example "GitHub trending". */
  origin?: string
  /** GitHub stars when the catalog was last refreshed. */
  stars?: number
}
export type Category = {name: string, group: string, summary: string}
/** The places a listing can come from. */
export const listingOrigins = ["GitHub trending", "Awesome Edge Computing", "Editor's pick"]

export function validateCatalog(entries: Project[], categories?: Category[]) {
  const ids = new Set<string>()
  const known = categories && new Set(categories.map(c => c.name))
  if (categories && known!.size !== categories.length) throw new Error("Duplicate category name")
  for (const c of categories ?? []) {
    if (!c.name?.trim() || !c.group?.trim() || typeof c.summary !== "string") throw new Error("Each category needs a name, a group and a summary")
  }
  for (const p of entries) {
    if (known && !known.has(p.category)) throw new Error(p.id + " uses the unknown category " + p.category)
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
    if (p.origin === undefined ? p.listing : !listingOrigins.includes(p.origin)) {
      throw new Error(p.id + " needs one of these origins: " + listingOrigins.join(", "))
    }
    if (p.listing && (p.launch || p.pilot)) throw new Error("A listing has no trial build: " + p.id)
  }
  return entries
}

export const themes = ["Phosphor", "Amber", "Ice"] as const
export const pageSize=24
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

export type CommandName = "run"|"search"|"category"|"group"|"trials"|"top"|"list"|"grid"|"random"|"saved"|"theme"|"explore"|"help"
export type CommandSpec = {
  name: CommandName
  aliases: readonly string[]
  /** What follows the command name, when it takes a value. */
  arg?: "project"|"text"|"category"|"group"|"theme"
  /** The older form without a slash: "word" must stand alone, "value" needs a value. */
  bare?: "word"|"value"
  summary: string
}
/** The one command table. The parser, the palette and the help dialog all read it. */
export const commands: readonly CommandSpec[] = [
  {name:"run", aliases:["open"], arg:"project", bare:"value", summary:"Open a project and check its free trial"},
  {name:"search", aliases:["find"], arg:"text", bare:"value", summary:"Find projects by name, topic or language"},
  {name:"category", aliases:[], arg:"category", summary:"Show one category"},
  {name:"group", aliases:["floor"], arg:"group", summary:"Show one floor of the arcade"},
  {name:"trials", aliases:[], summary:"Turn trials only on or off"},
  {name:"top", aliases:[], summary:"Sort by stars, highest first, or back again"},
  {name:"list", aliases:[], summary:"Show projects as a score table"},
  {name:"grid", aliases:[], summary:"Show projects as cabinets"},
  {name:"random", aliases:[], bare:"word", summary:"Open a trial picked at random"},
  {name:"saved", aliases:[], bare:"word", summary:"Show the projects saved on this device"},
  {name:"theme", aliases:[], arg:"theme", bare:"value", summary:"Change the screen tint"},
  {name:"explore", aliases:["ls","clear"], bare:"word", summary:"Clear every filter and show all projects"},
  {name:"help", aliases:["?"], bare:"word", summary:"Show this command list"},
]
const hints = {project:"<project>", text:"<text>", category:"<name>", group:"<name>", theme:"<name>"} as const
export function usage(c: CommandSpec) { return "/" + c.name + (c.arg ? " " + hints[c.arg] : "") }
function command(word: string) { return commands.find(c => c.name === word || c.aliases.includes(word)) }

/** Edits between two words, counting two swapped neighbours as one. */
function distance(a: string, b: string) {
  const rows = [Array.from({length: b.length + 1}, (_, j) => j)]
  for (let i = 1; i <= a.length; i++) {
    rows[i] = [i]
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
    }
  }
  return rows[a.length][b.length]
}
/** Up to three real commands closest to a mistyped one. Never empty: /help is the fallback. */
export function nearestCommands(word: string) {
  const scored = commands.map(c => ({name: c.name, gap: Math.min(...[c.name, ...c.aliases].map(n =>
    word && (n.startsWith(word) || word.startsWith(n)) ? 0 : distance(word, n)))}))
  const close = scored.filter(c => c.gap <= Math.max(1, Math.floor(word.length / 3))).sort((a, b) => a.gap - b.gap)
  return close.length ? close.slice(0, 3).map(c => c.name) : ["help" as CommandName]
}

export type Parsed = {action: CommandName | "unknown" | "none", value: string, suggestions?: CommandName[]}
/**
 * The single parser for the command bar.
 * A leading slash always means a command: an unknown one is reported, never searched.
 * Without a slash the text is a search, except for the older bare forms that cannot be
 * mistaken for one: a command word standing alone (help, saved…) or with a usable value.
 */
export function parseCommand(raw: string): Parsed {
  const text = raw.trim()
  const slash = text.startsWith("/")
  const [word = "", ...args] = (slash ? text.slice(1).trim() : text).toLowerCase().split(/\s+/)
  const value = args.join(" ")
  const spec = command(word)
  if (slash) {
    if (!word) return {action: "none", value: ""}
    if (!spec) return {action: "unknown", value: word, suggestions: nearestCommands(word)}
    return {action: spec.name, value: spec.arg ? value : ""}
  }
  if (spec?.bare === "word" && !value) return {action: spec.name, value: ""}
  if (spec?.bare === "value" && value && (spec.arg !== "theme" || themes.some(t => t.toLowerCase() === value))) {
    return {action: spec.name, value}
  }
  return {action: "search", value: text}
}

const flat = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ")
/** One of the names: an exact match, else the only one starting with the text, else the only one containing it. */
export function pickName<T extends string>(names: readonly T[], text: string): T | undefined {
  const want = flat(text)
  if (!want) return undefined
  const exact = names.find(n => flat(n) === want)
  if (exact) return exact
  for (const test of [(n: string) => flat(n).startsWith(want), (n: string) => flat(n).includes(want)]) {
    const found = names.filter(test)
    if (found.length) return found.length === 1 ? found[0] : undefined
  }
  return undefined
}
/** The project a value names: its id or name, else the only project the value matches. */
export function findProject(projects: Project[], text: string) {
  const want = flat(text)
  if (!want) return undefined
  const found = projects.find(p => p.id === want) || projects.find(p => flat(p.name) === want)
  if (found) return found
  const matches = matchProjects(projects, want)
  return matches.length === 1 ? matches[0] : undefined
}
export function groupNames(categories: Category[]) { return [...new Set(categories.map(c => c.group))] }
export function isTrial(p: Project) { return Boolean(p.pilot || p.launch) }

/** Stars as a score. Projects without a count keep their order after the ones that have one. */
export function topScores(projects: Project[]) {
  return projects.map((p, i) => ({p, i})).sort((a, b) => (b.p.stars ?? -1) - (a.p.stars ?? -1) || a.i - b.i).map(x => x.p)
}
/** A score counter: leading zeros shown dim, then the digits. */
export function scoreDigits(stars: number, width = 6) {
  const digits = String(Math.max(0, Math.round(stars)))
  return {zeros: "0".repeat(Math.max(0, width - digits.length)), digits}
}

export type PaletteOption = {
  key: string
  label: string
  /** The value a command still needs, for example <project>. */
  hint?: string
  detail: string
  /** What choosing the option puts in the field. */
  text: string
  /** True when the text is complete and can run. False when a value must follow. */
  run: boolean
}
export type Palette = {open: boolean, unknown: boolean, note: string, options: PaletteOption[]}
export const paletteLimit = 30

function commandOption(c: CommandSpec): PaletteOption {
  const also = c.aliases.length ? " · also " + c.aliases.map(a => "/" + a).join(", ") : ""
  return {key: "command-" + c.name, label: "/" + c.name, hint: c.arg && hints[c.arg], detail: c.summary + also,
    text: "/" + c.name + (c.arg ? " " : ""), run: !c.arg}
}
/** What the command bar offers for the text typed so far. Only text with a leading slash opens it. */
export function palette(raw: string, {projects, categories}: {projects: Project[], categories: Category[]}): Palette {
  const text = raw.trimStart()
  if (!text.startsWith("/")) return {open: false, unknown: false, note: "", options: []}
  const body = text.slice(1).trimStart()
  const gap = body.search(/\s/)
  const word = (gap < 0 ? body : body.slice(0, gap)).toLowerCase()
  const unknown = (): Palette => ({open: true, unknown: true, options: nearestCommands(word).map(n => commandOption(command(n)!)),
    note: "Unknown command /" + word + ". Nearest commands:"})
  if (gap < 0) {
    const names = (c: CommandSpec) => [c.name, ...c.aliases]
    const starts = commands.filter(c => names(c).some(n => n.startsWith(word)))
    const holds = commands.some(c => names(c).includes(word)) ? [] : commands.filter(c => !starts.includes(c) && names(c).some(n => n.includes(word)))
    const found = [...starts, ...holds]
    return found.length ? {open: true, unknown: false, note: word ? "" : "Commands", options: found.map(commandOption)} : unknown()
  }
  const spec = command(word)
  if (!spec) return unknown()
  const rest = flat(body.slice(gap))
  const some = (note: string, options: PaletteOption[], none: string): Palette =>
    ({open: true, unknown: false, note: options.length ? note : none, options})
  const count = (test: (p: Project) => boolean) => { const n = projects.filter(test).length; return n + (n === 1 ? " project" : " projects") }
  switch (spec.arg) {
    case "project": {
      const rank = (p: Project) => (p.id === rest || flat(p.name) === rest ? 0 : flat(p.name).startsWith(rest) ? 3 : 6) + (isTrial(p) ? 0 : p.listing ? 2 : 1)
      const found = (rest ? matchProjects(projects, rest) : projects).map((p, i) => ({p, i})).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
      return some(found.length > paletteLimit ? "Showing " + paletteLimit + " of " + found.length + ". Keep typing to narrow the list." : "Projects, trials first",
        found.slice(0, paletteLimit).map(({p}) => ({key: "project-" + p.id, label: p.name, text: "/" + word + " " + p.id, run: true,
          detail: p.category + " · " + (isTrial(p) ? "Free trial" : p.listing ? "Source only" : "Pending")})),
        "No project matches “" + rest + "”.")
    }
    case "theme":
      return some("Screen tints", themes.filter(t => t.toLowerCase().includes(rest)).map(t =>
        ({key: "theme-" + t, label: t, detail: "Screen tint", text: "/theme " + t.toLowerCase(), run: true})),
        "No tint is called “" + rest + "”. Choose " + themes.join(", ") + ".")
    case "category": {
      const all: PaletteOption = {key: "category-all", label: "All", detail: "Every category · " + count(() => true), text: "/" + word + " all", run: true}
      const found = categories.filter(c => flat(c.name).includes(rest)).map((c, i) =>
        ({key: "category-" + i + "-" + c.name, label: c.name, detail: c.group + " · " + count(p => p.category === c.name), text: "/" + word + " " + flat(c.name), run: true}))
      return some("Categories", "all".includes(rest) ? [all, ...found] : found, "No category matches “" + rest + "”.")
    }
    case "group": {
      const all: PaletteOption = {key: "group-all", label: "All", detail: "Every floor · " + count(() => true), text: "/" + word + " all", run: true}
      const found = groupNames(categories).filter(g => flat(g).includes(rest)).map((g, i) =>
        ({key: "group-" + i + "-" + g, label: g, detail: categories.filter(c => c.group === g).length + " categories · " + count(p => p.group === g), text: "/" + word + " " + flat(g), run: true}))
      return some("Floors", "all".includes(rest) ? [all, ...found] : found, "No floor matches “" + rest + "”.")
    }
    case "text":
      return some("", rest ? [{key: "search", label: "Search for “" + rest + "”", detail: count(p => matchProjects([p], rest).length > 0).replace(/ project/, " matching project"),
        text: "/" + word + " " + rest, run: true}] : [], "Type what to look for, for example /search photos.")
    default:
      return {open: true, unknown: false, note: "", options: [commandOption(spec)]}
  }
}
