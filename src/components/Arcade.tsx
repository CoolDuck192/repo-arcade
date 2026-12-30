import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import {
  ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight, CircleHelp,
  CodeXml, FolderOpen, Grid2x2, List, Monitor, Pause, Play, Search,
  Shuffle, Star, Terminal, X,
} from "lucide-react"
import {
  commands, findProject, forge, groupNames, isTrial, matchProjects, pageSize, palette, parseCommand, pickName,
  repository, scoreDigits, source, themes, topScores, usage,
  type Category, type PaletteOption, type Parsed, type Project, type Theme,
} from "../lib/catalog"
import {ProjectArt} from "./ProjectArt"

const tones = 8
const states = {trial: "Free trial", listing: "Source only", pending: "Pending"} as const
const stateOf = (p: Project) => isTrial(p) ? "trial" : p.listing ? "listing" : "pending"
const typed = (text: string) => text.trimStart().startsWith("/")
const count = (n: number, word = "project") => n + " " + word + (n === 1 ? "" : "s")
const place = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? "TH" : ["TH", "ST", "ND", "RD"][n % 10] ?? "TH")

function storeValue(key: string, value: string) {
  try { localStorage.setItem("repo-arcade-" + key, value) } catch { /* Browsing with storage disabled */ }
}

function Score({stars}: {stars?: number}) {
  if (stars === undefined) return null
  const {zeros, digits} = scoreDigits(stars)
  const plain = stars.toLocaleString("en-US") + (stars === 1 ? " star" : " stars")
  return <span className="score" title={plain}>
    <Star size={11} fill="currentColor" aria-hidden="true"/>
    <span aria-hidden="true"><i>{zeros}</i>{digits}</span>
    <span className="sr-only">{plain}</span>
  </span>
}

type Choice = {value: string, text: string, count?: number, tone?: number, prefix?: string, title?: string}
/** One tab stop. Arrow keys, Home and End move and choose, as in any group of radio buttons. */
function Radios({label, value, choices, onChange, className}:
  {label: string, value: string, choices: Choice[], onChange: (value: string) => void, className: string}) {
  const box = useRef<HTMLDivElement>(null)
  const current = Math.max(0, choices.findIndex(c => c.value === value))
  function onKeyDown(e: KeyboardEvent) {
    const move = ({ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1} as Record<string, number>)[e.key]
    const next = move ? (current + move + choices.length) % choices.length
      : e.key === "Home" ? 0 : e.key === "End" ? choices.length - 1 : -1
    if (next < 0 || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    onChange(choices[next].value)
    const button = box.current?.querySelectorAll<HTMLElement>("[role=radio]")[next]
    button?.focus()
    button?.scrollIntoView({block: "nearest", inline: "nearest"})
  }
  return <div ref={box} role="radiogroup" aria-label={label} className={className} onKeyDown={onKeyDown}>
    {choices.map((c, i) => <button key={c.value} role="radio" aria-checked={i === current} tabIndex={i === current ? 0 : -1}
      aria-label={c.count === undefined ? undefined : c.text + ", " + count(c.count)}
      data-tone={c.tone} data-empty={c.count === 0 || undefined} title={c.title || undefined} onClick={() => onChange(c.value)}>
      {c.prefix && <b aria-hidden="true">{c.prefix}</b>}<span>{c.text}</span>{c.count !== undefined && <small>{c.count}</small>}
    </button>)}
  </div>
}

type Props = {projects: Project[], categories?: Category[], scene?: ReactNode, children: ReactNode}
export default function Arcade({projects, categories = [], scene, children}: Props) {
  const [theme, setTheme] = useState<Theme>("Phosphor")
  const [paused, setPaused] = useState(false)
  const [text, setText] = useState("")
  // The plain search that stays in force while a slash command is being typed.
  const [kept, setKept] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [group, setGroup] = useState("")
  const [category, setCategory] = useState("")
  const [saved, setSaved] = useState<string[]>([])
  const [favorites, setFavorites] = useState(false)
  const [trials, setTrials] = useState(false)
  const [top, setTop] = useState(false)
  const [limit, setLimit] = useState(pageSize)
  const [list, setList] = useState(false)
  const [message, setMessage] = useState("")
  const [preview, setPreview] = useState<Project>()
  const [trialNote, setTrialNote] = useState("")
  const field = useRef<HTMLInputElement>(null)
  const options = useRef<HTMLUListElement>(null)
  const tints = useRef<HTMLDetailsElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  const info = useRef<HTMLDialogElement>(null)

  const groups = useMemo(() => groupNames(categories), [categories])
  const tone = useMemo(() => new Map(categories.map((c, i) => [c.name, i % tones])), [categories])
  const available = useMemo(() => projects.filter(isTrial), [projects])
  const best = useMemo(() => topScores(projects).find(p => p.stars !== undefined), [projects])

  // A bare "run x" or "open x" is only a command when x names one project. Otherwise the words are a search.
  function read(input: string): Parsed {
    const parsed = parseCommand(input)
    return !typed(input) && parsed.action === "run" && !findProject(projects, parsed.value)
      ? {action: "search", value: input.trim()} : parsed
  }
  const command = typed(text)
  const now = read(text)
  const plain = command ? read(kept) : now
  const needle = command && (now.action === "search" || now.action === "run") && now.value ? now.value
    : plain.action === "search" || plain.action === "run" ? plain.value : ""
  const menu = useMemo(() => palette(text, {projects, categories}), [text, projects, categories])
  const listed = open && menu.open

  const pool = matchProjects(trials ? available : projects, needle).filter(p => !favorites || saved.includes(p.id))
  const floor = group ? pool.filter(p => p.group === group) : pool
  const chosen = category ? floor.filter(p => p.category === category) : floor
  const visible = top ? topScores(chosen) : chosen
  const shelf = categories.filter(c => !group || c.group === group)
  const filtered = Boolean(needle || favorites || trials || group || category)
  useEffect(() => setLimit(pageSize), [category, group, needle, favorites, trials, top])

  function reset(showSaved = false) {
    setText("")
    setKept("")
    setOpen(false)
    setGroup("")
    setCategory("")
    setFavorites(showSaved)
    setTrials(false)
    setTop(false)
    setMessage("")
  }

  function save(id: string) {
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id]
    setSaved(next)
    storeValue("saved", JSON.stringify(next))
  }

  function switchTheme(name: Theme) {
    setTheme(name)
    storeValue("theme", name)
    document.documentElement.dataset.theme = name
    if (tints.current) tints.current.open = false
  }

  function showDetails(p: Project) {
    setTrialNote(p.pilot && !p.launch ? "Checking trial availability…" : "")
    setPreview(p)
    info.current?.showModal()
  }

  // Only check the launcher on demand. Opening details never creates a trial,
  // and a source-only listing has no launcher address to ask.
  useEffect(() => {
    if (!preview?.pilot || preview.launch) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 65000)
    let current = true
    const config = new URL("/trial-config", preview.pilot)
    config.searchParams.set("project", preview.id)
    fetch(config, {signal: controller.signal, credentials: "omit"})
      .then(async response => {
        if (!response.ok) throw Error("Trial offline")
        const data = await response.json()
        if (!current) return
        if (data.configured === true && data.project === preview.id) {
          const availability = "Free trial · 10 minutes · No sign-up"
          setTrialNote(preview.id === "voicestudio"
            ? availability + (data.speech ? " · ElevenLabs enabled" : " · Sample audio only")
            : availability)
          setPreview({...preview, launch: preview.pilot})
        } else setTrialNote("Trial offline right now")
      })
      .catch(() => { if (current) setTrialNote("Trial temporarily unavailable") })
      .finally(() => clearTimeout(timer))
    return () => { current = false; clearTimeout(timer); controller.abort() }
  }, [preview])

  function random() {
    if (!projects.length) {
      setMessage("There are no builds to pick from yet.")
      return undefined
    }
    const pool = available.length > 1 ? available.filter(p => p.id !== preview?.id) : available.length ? available : projects
    const pick = pool[Math.floor(Math.random() * pool.length)]
    showDetails(pick)
    return pick
  }

  function focusField() {
    const input = field.current
    if (!input) return
    input.focus()
    requestAnimationFrame(() => input.setSelectionRange(input.value.length, input.value.length))
  }

  /** Put text in the field and show what the palette offers for it. */
  function offer(next: string) {
    const offered = palette(next, {projects, categories})
    setText(next)
    setOpen(offered.open)
    setActive(offered.options.length && !offered.unknown ? 0 : -1)
    focusField()
  }

  function openCommands() {
    setMessage("")
    offer("/")
  }

  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as Theme) || "Phosphor")
    setPaused(document.documentElement.dataset.motion === "paused")
    try {
      const bookmarks: unknown = JSON.parse(localStorage.getItem("repo-arcade-saved") || "[]")
      if (Array.isArray(bookmarks)) setSaved(projects.map(p => p.id).filter(id => bookmarks.includes(id)))
    } catch { /* Ignore invalid local settings. */ }
  }, [projects])

  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || info.current?.open || help.current?.open) return
      if (e.key === "Escape") {
        if (tints.current?.open) {
          tints.current.open = false
          tints.current.querySelector("summary")?.focus()
        } else {
          reset()
          field.current?.blur()
        }
      }
      const target = e.target as HTMLElement
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement || target.isContentEditable) return
      if (e.key === "/") {
        e.preventDefault()
        openCommands()
      }
      if (e.key === "?") help.current?.showModal()
      if (e.key.toLowerCase() === "r") random()
    }
    function closeTints(e: Event) {
      if (tints.current && !tints.current.contains(e.target as Node)) tints.current.open = false
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", closeTints)
    document.addEventListener("focusin", closeTints)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", closeTints)
      document.removeEventListener("focusin", closeTints)
    }
  })

  useEffect(() => {
    if (listed && active >= 0) options.current?.children[active]?.scrollIntoView({block: "nearest"})
  }, [listed, active, text])
  // Set last, once the shortcuts above are listening. Tests wait for it before pressing keys.
  useEffect(() => { document.documentElement.dataset.arcade = "ready" }, [])

  /** Run what the field holds. Every branch says what happened in the status line. */
  function run(input: string) {
    const slash = typed(input)
    const cmd = read(input)
    // A slash command hands the field back to the search that was there. An older bare command clears it.
    const done = (said: string) => {
      setMessage(said)
      setText(slash ? kept : "")
      if (!slash) setKept("")
      setOpen(false)
      setActive(-1)
    }
    const retry = (said: string) => {
      setMessage(said)
      if (slash) offer(input)
    }
    const within = (test: (p: Project) => boolean) => count(pool.filter(test).length)
    switch (cmd.action) {
      case "none":
        setMessage("Type a command, or pick one from the list.")
        offer("/")
        return
      case "unknown":
        setMessage("Unknown command /" + cmd.value + ". Try " + (cmd.suggestions ?? []).map(n => "/" + n).join(", ").replace(/, ([^,]+)$/, " or $1") + ".")
        setOpen(true)
        setActive(-1)
        return
      case "search":
        if (!cmd.value) return slash ? retry("Type what to look for after /search.") : undefined
        setText(cmd.value)
        setKept(cmd.value)
        setOpen(false)
        setMessage(count(matchProjects(trials ? available : projects, cmd.value).length) + " for “" + cmd.value + "”.")
        return
      case "run": {
        const p = findProject(projects, cmd.value)
        if (!p) return retry(cmd.value ? "No single project matches “" + cmd.value + "”. Pick one from the list." : "Choose a project to open.")
        if (p.launch) window.open(p.launch, "_blank", "noopener,noreferrer")
        else showDetails(p)
        return done("Opened " + p.name + ".")
      }
      case "category": {
        if (cmd.value === "all") { setCategory(""); return done("Showing every category.") }
        const name = pickName(categories.map(c => c.name), cmd.value)
        if (!name) return retry(cmd.value ? "No single category matches “" + cmd.value + "”." : "Choose a category.")
        setGroup(categories.find(c => c.name === name)!.group)
        setCategory(name)
        return done("Category: " + name + " · " + within(p => p.category === name) + ".")
      }
      case "group": {
        if (cmd.value === "all") { setGroup(""); setCategory(""); return done("Showing every floor.") }
        const name = pickName(groups, cmd.value)
        if (!name) return retry(cmd.value ? "No single floor matches “" + cmd.value + "”." : "Choose a floor.")
        setGroup(name)
        setCategory("")
        return done("Floor: " + name + " · " + within(p => p.group === name) + ".")
      }
      case "trials":
        setTrials(!trials)
        return done(trials ? "Trials only is off. Showing every project." : "Trials only: " + count(available.length) + " you can play now.")
      case "top":
        if (!best) return done("No scores are recorded yet.")
        setTop(!top)
        return done(top ? "Back to the default order." : "Top scores: sorted by stars, highest first.")
      case "list": setList(true); return done("List view: the score table.")
      case "grid": setList(false); return done("Grid view: the cabinets.")
      case "random": {
        const pick = random()
        return pick ? done("Picked " + pick.name + " at random.") : undefined
      }
      case "saved":
        reset(true)
        setMessage(saved.length ? "Showing your " + count(saved.length, "saved project") + "." : "Nothing saved yet. Use the bookmark on a project.")
        return
      case "theme": {
        const name = pickName(themes, cmd.value)
        if (!name) return retry("Choose a screen tint: " + themes.join(", ").toLowerCase() + ".")
        switchTheme(name)
        return done("Screen tint: " + name + ".")
      }
      case "explore":
        reset()
        setMessage("Filters cleared. Showing all " + count(projects.length) + ".")
        return
      case "help":
        help.current?.showModal()
        return done("Opened the command list.")
    }
  }

  function choose(option: PaletteOption) {
    if (option.run) run(option.text)
    else {
      setMessage("")
      offer(option.text)
    }
  }

  function onFieldKey(e: KeyboardEvent<HTMLInputElement>) {
    const size = menu.options.length
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && command) {
      e.preventDefault()
      const step = e.key === "ArrowDown" ? 1 : -1
      setOpen(true)
      if (size) setActive(!listed ? Math.max(0, active) : active < 0 ? (step > 0 ? 0 : size - 1) : (active + step + size) % size)
    } else if (e.key === "Tab" && listed && size && !e.shiftKey) {
      e.preventDefault()
      setMessage("")
      offer(menu.options[Math.max(0, active)].text)
    } else if (e.key === "Escape") {
      if (listed) setOpen(false)
      else if (text) { setText(""); setKept(""); setMessage("") }
      else return
      e.preventDefault()
      e.stopPropagation()
    }
  }

  function pressStart() {
    setTrials(true)
    setFavorites(false)
    setMessage("Trials only: " + count(available.length) + " you can play now.")
    document.getElementById("catalog")?.scrollIntoView({block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"})
  }

  function bookmark(p: Project) {
    const on = saved.includes(p.id)
    return <button className="icon bookmark" onClick={() => save(p.id)}
      aria-label={(on ? "Unsave " : "Save ") + p.name} aria-pressed={on}>
      <Bookmark size={17} fill={on ? "currentColor" : "none"}/>
    </button>
  }

  function actions(p: Project, inDialog = false) {
    return <div className="actions flex items-center">
      <a className="source" target="_blank" rel="noopener noreferrer" href={source(p)}
        aria-label={"View " + p.name + " source on " + forge(p)}><CodeXml size={17}/> Source</a>
      {p.launch ? <a className="run" target="_blank" rel="noopener noreferrer" href={p.launch}
        aria-label={"Run " + p.name + " in a new tab"}><Play size={13} fill="currentColor"/> Run</a>
        : !inDialog && <button className={isTrial(p) ? "run" : "run quiet"} onClick={() => showDetails(p)}>
          {isTrial(p) ? "Play" : "Details"} <ChevronRight size={15}/></button>}
    </div>
  }

  const floors: Choice[] = [{value: "", text: "All", count: pool.length},
    ...groups.map((g, i) => ({value: g, text: g, prefix: i + 1 + "F", count: pool.filter(p => p.group === g).length}))]
  const rows: Choice[] = [{value: "", text: group ? "Whole floor" : "All", count: floor.length},
    ...shelf.map(c => ({value: c.name, text: c.name, tone: tone.get(c.name), title: c.summary,
      count: floor.filter(p => p.category === c.name).length}))]
  const blurb = categories.find(c => c.name === category)?.summary
  const heading = favorites ? "Saved projects" : needle ? "Search results" : category || group || "All projects"

  return <>
    <header>
      <div className="wrap top flex items-center">
        <a className="logo flex items-center" href="/" aria-label="Repo Arcade home">
          <i className="terminal-mark" aria-hidden="true"/>
          <span>Repo<span>Arcade</span></span>
        </a>
        <nav className="flex" aria-label="Catalog">
          <button aria-pressed={!favorites} onClick={() => reset()}><Grid2x2/> Explore</button>
          <button aria-pressed={favorites} onClick={() => reset(true)}><Bookmark/> Saved<small>{String(saved.length).padStart(2, "0")}</small></button>
          <button onClick={() => random()}><Shuffle/> Random</button>
        </nav>
        <div className="tools ml-auto flex items-center">
          <details ref={tints}>
            <summary aria-label={"Screen tint: " + theme}><span className="swatch"/><span>{theme}</span><ChevronDown size={15}/></summary>
            <div className="panel">
              {themes.map(t => <button key={t} data-theme={t} onClick={() => switchTheme(t)}>
                <span className="swatch"/>{t}{theme === t && <Check size={14}/>}
              </button>)}
              <button className="motion" onClick={() => {
                const next = paused ? "running" : "paused"
                document.documentElement.dataset.motion = next
                storeValue("motion", next)
                setPaused(!paused)
              }}>{paused ? <Play size={14}/> : <Pause size={14}/>}{paused ? "Resume attract mode" : "Pause attract mode"}</button>
            </div>
          </details>
          <button className="icon" title="Help and commands (?)" aria-label="Help and commands" onClick={() => help.current?.showModal()}><CircleHelp size={20}/></button>
        </div>
      </div>
    </header>
    <main>
      <div className="hero">
        <div className="scene" aria-hidden="true">{scene}</div>
        <div className="wrap hero-inner">
          <div className="hud" aria-hidden="true">
            <span><b>1UP</b>{String(projects.length).padStart(3, "0")} games</span>
            <span><b>Hi-score</b>{best ? String(best.stars).padStart(6, "0") + " " + best.name : "------"}</span>
            <span><b>Credit</b>Free play</span>
          </div>
          <div className="intro">
            {children}
            <p className="tagline">Open-source projects on free play. Read the source, then try one in a disposable sandbox for 10 minutes.</p>
            <form role="search" onSubmit={e => { e.preventDefault(); listed && active >= 0 && menu.options[active] ? choose(menu.options[active]) : run(text) }}
              onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
              <ChevronRight strokeWidth={3} aria-hidden="true"/>
              <input type="text" ref={field} value={text} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off"
                role="combobox" aria-expanded={listed} aria-controls="command-list" aria-autocomplete="list" aria-haspopup="listbox"
                aria-activedescendant={listed && active >= 0 && menu.options[active] ? "command-option-" + active : undefined}
                aria-label="Search projects or type a command" placeholder="Search, or type / for commands"
                onKeyDown={onFieldKey}
                onChange={e => {
                  const next = e.target.value
                  const offered = palette(next, {projects, categories})
                  setText(next)
                  if (!typed(next)) setKept(next)
                  setMessage("")
                  setOpen(offered.open)
                  setActive(offered.options.length && !offered.unknown ? 0 : -1)
                }}/>
              {text && <button type="button" className="icon clear" aria-label="Clear search"
                onClick={() => { setText(""); setKept(""); setMessage(""); setOpen(false); field.current?.focus() }}><X size={18}/></button>}
              <button type="button" className="slash" aria-label="Show commands" aria-expanded={listed} title="Commands (/)"
                onMouseDown={e => e.preventDefault()}
                onClick={() => { if (command) { setOpen(!listed); focusField() } else openCommands() }}><kbd>/</kbd><span>Commands</span></button>
              <div className="palette" hidden={!listed}>
                {menu.note && <p className={menu.unknown ? "note unknown" : "note"}>{menu.note}</p>}
                <ul role="listbox" id="command-list" aria-label="Commands" ref={options}>
                  {menu.options.map((o, i) => <li key={o.key} role="option" id={"command-option-" + i} aria-selected={i === active}
                    onMouseDown={e => e.preventDefault()} onMouseMove={() => { if (i !== active) setActive(i) }} onClick={() => choose(o)}>
                    <span className="name">{o.label}{o.hint && <i> {o.hint}</i>}</span><span className="detail">{o.detail}</span>
                  </li>)}
                </ul>
                <p className="keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> move <kbd>Tab</kbd> complete <kbd>Enter</kbd> run <kbd>Esc</kbd> close</p>
              </div>
            </form>
            <p className="said" role="status" aria-live="polite">{message}</p>
            <span className="sr-only" aria-live="polite">{listed ? menu.note + " " + count(menu.options.length, "option") + "." : ""}</span>
            <div className="cta flex items-center flex-wrap">
              <button type="button" className="start" onClick={pressStart}>
                <Play size={12} fill="currentColor" aria-hidden="true"/><span>Press start</span><small>{count(available.length, "free trial")}</small>
              </button>
              <span className="tip">Press <kbd>/</kbd> for commands</span>
            </div>
          </div>
        </div>
      </div>

      <section id="catalog" className="wrap catalog" aria-label={favorites ? "Saved projects" : "Explore projects"}>
        <div className="toolbar flex items-center justify-between">
          <h2><span className="eyebrow" aria-hidden="true">Select game</span>{heading} <small aria-live="polite">{visible.length}</small></h2>
          {projects.length > 0 && <div className="controls flex items-center flex-wrap">
            <button className="trial-filter" aria-pressed={trials} onClick={() => setTrials(!trials)}>
              <Play size={12} fill="currentColor"/> Trials only <span>{available.length}</span>
            </button>
            {best && <Radios label="Order" className="order" value={top ? "top" : ""} onChange={v => setTop(v === "top")}
              choices={[{value: "", text: "Default"}, {value: "top", text: "Top scores"}]}/>}
            <div className="layouts flex">
              <button className="icon" aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><Grid2x2 size={16}/></button>
              <button className="icon" aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><List size={17}/></button>
            </div>
          </div>}
          {!projects.length && <button className="help-link" onClick={() => help.current?.showModal()}><Terminal size={15}/> Commands</button>}
        </div>
        {groups.length > 1 && <Radios label="Floor" className="floors" value={group} choices={floors}
          onChange={g => { setGroup(g); setCategory("") }}/>}
        {(group || groups.length < 2) && shelf.length > 1 && <Radios label="Category" className="chips" value={category} choices={rows} onChange={setCategory}/>}
        {blurb && <p className="blurb"><b>{category}</b> {blurb}</p>}
        {visible.length ? <div className={list ? "cards rows" : "cards"}>
          {visible.slice(0, limit).map((p, i) => <article key={p.id} data-tone={tone.get(p.category)} data-state={stateOf(p)}>
            <div className="label">
              {top && p.stars !== undefined && <b className="rank">{place(i + 1)}</b>}
              <span className="cat">{p.category}</span>
              {bookmark(p)}
            </div>
            <button className="cover" onClick={() => showDetails(p)} aria-label={"About " + p.name}>
              {p.cover ? <img src={p.cover} alt="" width="288" height="136"/> : <ProjectArt project={p}/>}
              <span className="lamp" aria-hidden="true">{states[stateOf(p)]}</span>
            </button>
            <div className="body">
              <h3><button onClick={() => showDetails(p)}>{p.name}</button></h3>
              <p>{p.summary}</p>
              <div className="stats"><span className="lamp">{states[stateOf(p)]}</span><span>{p.language}</span><Score stars={p.stars}/>{p.origin && <span className="origin">via {p.origin}</span>}</div>
              {actions(p)}
            </div>
          </article>)}
        </div> : <div className="empty">
          {favorites ? <Bookmark/> : needle ? <Search/> : <Monitor/>}
          <h3>{favorites && !saved.length ? "No saved projects" : filtered ? "No matching projects" : "No builds yet"}</h3>
          <p>{favorites && !saved.length ? "Use the bookmark on a project to save it here." : filtered ? "Clear the filters to see all available projects." : "Projects will appear here when their builds are ready."}</p>
          {filtered && <button className="run" onClick={() => reset()}><FolderOpen size={16}/> Explore all</button>}
        </div>}
        {visible.length > limit && <div className="more">
          <button className="trial-filter" onClick={() => setLimit(limit + pageSize)}>Show {Math.min(pageSize, visible.length - limit)} more <ChevronDown size={16}/></button>
          <span>{limit} / {visible.length}</span>
        </div>}
      </section>
    </main>
    <footer className="wrap flex items-center justify-between">
      <span>Repo Arcade <span aria-hidden="true">_</span> <span className="free">Free play</span></span>
      <button onClick={() => help.current?.showModal()}><kbd>?</kbd> Commands and shortcuts</button>
    </footer>
    <dialog ref={help} aria-labelledby="help-title" onClick={e => { if (e.target === help.current) help.current.close() }}>
      <div className="sheet">
        <button className="icon close" aria-label="Close commands" onClick={() => help.current?.close()}><X size={20}/></button>
        <h2 id="help-title"><Terminal/> Commands</h2>
        <p>Press <kbd>/</kbd> anywhere, or tap the <kbd>/</kbd> button in the search field, to open the command list. Type to narrow it, then press Enter.</p>
        <dl className="commands">{commands.map(c => <div key={c.name}>
          <dt>{usage(c)}</dt>
          <dd>{c.summary}.{c.aliases.length > 0 && <span> Also {c.aliases.map(a => "/" + a).join(", ")}.</span>}</dd>
        </div>)}</dl>
        <p>Text without a slash searches as you type.</p>
        <div className="shortcuts flex flex-wrap gap-4"><span><kbd>/</kbd> Commands</span> <span><kbd>R</kbd> Random</span> <span><kbd>?</kbd> Help</span> <span><kbd>Esc</kbd> Close or reset</span></div>
      </div>
    </dialog>
    <dialog ref={info} aria-labelledby="details-title" onClose={() => setPreview(undefined)} onClick={e => { if (e.target === info.current) info.current.close() }}>
      {preview && <div className="sheet" data-tone={tone.get(preview.category)} data-state={preview.launch ? "ready" : stateOf(preview)}>
        <button className="icon close" aria-label="Close project" onClick={() => info.current?.close()}><X size={20}/></button>
        <div className="label"><span className="cat">{preview.category}</span>{preview.group && <span className="floor">{preview.group}</span>}</div>
        <h2 id="details-title">{preview.name}</h2>
        <p>{preview.summary}</p>
        {preview.tip && <p>{preview.tip}</p>}
        <dl className="facts">
          <div><dt>Version</dt><dd>{preview.version}</dd></div>
          <div><dt>Language</dt><dd>{preview.language}</dd></div>
          {preview.stars !== undefined && <div><dt>Score</dt><dd><Score stars={preview.stars}/></dd></div>}
          {preview.origin && <div><dt>Found on</dt><dd>{preview.origin}</dd></div>}
        </dl>
        <div className="repo-line">
          <a href={repository(preview)} target="_blank" rel="noopener noreferrer"
            aria-label={"Open " + preview.repository + " on " + forge(preview) + " in a new tab"}>
            <span>{preview.host || "github.com"}/{preview.repository}</span><ArrowUpRight size={15} aria-hidden="true"/>
          </a>
          <code>{preview.revision.length === 64 ? "sha256 " : "@ "}{preview.revision.slice(0, 7)}</code>
        </div>
        {preview.listing ? <p className="pending" role="status">Source only · No trial build here. Read the code at the pinned commit.</p>
          : trialNote ? <p className="pending" role="status">{trialNote}</p>
          : !preview.launch && <p className="pending">{preview.pending || "Deployment pending"}</p>}
        <div className="detail-actions flex items-center gap-3">{bookmark(preview)}{actions(preview, true)}</div>
      </div>}
    </dialog>
  </>
}
