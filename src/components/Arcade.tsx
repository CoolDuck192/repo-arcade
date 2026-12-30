import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight, CircleHelp,
  CodeXml, Command, FolderOpen, Grid2x2, List, Monitor, Pause, Play, Search,
  Shuffle, Terminal, X,
} from "lucide-react"
import { matchProjects, parseCommand, themes, forge, repository, source, pageSize, type Category, type Project, type Theme } from "../lib/catalog"
import {ProjectArt} from "./ProjectArt"

const examples = [
  ["explore", "Show all projects"],
  ["search <text>", "Find a project by name, topic or language"],
  ["run <name>", "Open a build"],
  ["random", "Pick a project at random"],
  ["saved", "Show your bookmarks on this device"],
  ["theme amber", "Switch to Amber, Ice or Phosphor"],
  ["help", "Show this command list"],
]

function storeValue(key: string, value: string) {
  try { localStorage.setItem("repo-arcade-" + key, value) } catch { /* Browsing with storage disabled */ }
}

type Props = {projects: Project[], categories?: Category[], computer?: ReactNode, children: ReactNode}
export default function Arcade({projects, computer, children}: Props) {
  const [theme, setTheme] = useState<Theme>("Phosphor")
  const [paused, setPaused] = useState(false)
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All")
  const [saved, setSaved] = useState<string[]>([])
  const [favorites, setFavorites] = useState(false)
  const [trials, setTrials] = useState(false)
  const [limit,setLimit] = useState(pageSize)
  const [list, setList] = useState(false)
  const [message, setMessage] = useState("")
  const [preview, setPreview] = useState<Project>()
  const [pilotNote, setPilotNote] = useState("")
  const search = useRef<HTMLInputElement>(null)
  const palette = useRef<HTMLDetailsElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  const info = useRef<HTMLDialogElement>(null)
  const categories = ["All", ...new Set(projects.map(p => p.category))]
  const filter = parseCommand(query)
  const needle = ["search","run"].includes(filter.action) ? filter.value : ""
  const available = projects.filter(p=>p.pilot||p.launch)
  const visible = matchProjects(trials?available:projects,needle).filter(p =>
    (!favorites || saved.includes(p.id)) && (category === "All" || p.category === category))
  useEffect(()=>setLimit(pageSize),[category,needle,favorites,trials])

  function start(showSaved = false) {
    setQuery("")
    setCategory("All")
    setFavorites(showSaved)
    setTrials(false)
    setMessage("")
  }

  function save(id: string) {
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id]
    setSaved(next)
    storeValue("saved", JSON.stringify(next))
  }

  function switchTheme(name: Theme) {
    setTheme(name)
    storeValue("theme",name)
    document.documentElement.dataset.theme = name
    if (palette.current) palette.current.open = false
  }

  function showDetails(p: Project) {
    setPilotNote(p.pilot && !p.launch ? "Checking pilot availability…" : "")
    setPreview(p)
    info.current?.showModal()
  }

  // Only check the launcher on demand. Opening details never creates a trial.
  useEffect(() => {
    if(!preview?.pilot || preview.launch) return
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),65000)
    let current = true
    const config = new URL("/trial-config",preview.pilot)
    config.searchParams.set("project",preview.id)
    fetch(config,{signal:controller.signal,credentials:"omit"})
      .then(async response=>{
        if(!response.ok) throw Error("Pilot offline")
        const data = await response.json()
        if(!current) return
        if(data.configured === true && data.project===preview.id) {
          const availability = data.invite ? "Private pilot · Invite required" : "Pilot available"
          setPilotNote(preview.id==="voicestudio"
            ? availability+(data.speech ? " · ElevenLabs enabled" : " · Sample audio only")
            : availability)
          setPreview({...preview,launch:preview.pilot})
        } else setPilotNote("Private pilot · Activation pending")
      })
      .catch(()=>{if(current) setPilotNote("Pilot temporarily unavailable")})
      .finally(()=>clearTimeout(timer))
    return ()=>{current=false; clearTimeout(timer); controller.abort()}
  },[preview])

  function random() {
    if (!projects.length) {
      setMessage("There are no builds to pick from yet.")
      return
    }
    const pool = available.length > 1 ? available.filter(p => p.id !== preview?.id) : available.length ? available : projects
    showDetails(pool[Math.floor(Math.random() * pool.length)])
  }

  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as Theme) || "Phosphor")
    setPaused(document.documentElement.dataset.motion === "paused")
    try {
      const bookmarks: unknown = JSON.parse(localStorage.getItem("repo-arcade-saved") || "[]")
      if (Array.isArray(bookmarks)) setSaved(projects.map(p => p.id).filter(id => bookmarks.includes(id)))
    } catch { /* Ignore invalid local settings. */ }
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || info.current?.open || help.current?.open) return
      if (e.key === "Escape") {
        if (palette.current?.open) {
          palette.current.open = false
          palette.current.querySelector("summary")?.focus()
        } else {
          start()
          search.current?.blur()
        }
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key === "/") {
        e.preventDefault()
        search.current?.focus()
        search.current?.select()
      }
      if (e.key === "?") help.current?.showModal()
      if (e.key.toLowerCase() === "r") random()
    }
    function closePalette(e: Event) {
      if (palette.current && !palette.current.contains(e.target as Node)) palette.current.open = false
    }
    document.addEventListener("keydown",onKey)
    document.addEventListener("pointerdown",closePalette)
    document.addEventListener("focusin",closePalette)
    return () => {
      document.removeEventListener("keydown",onKey)
      document.removeEventListener("pointerdown",closePalette)
      document.removeEventListener("focusin",closePalette)
    }
  },[preview, projects])

  function execute() {
    setMessage("")
    switch (filter.action) {
      case "run": {
        const name = filter.value
        const p = projects.find(p => p.id === name || p.name.toLowerCase() === name)
          || (name && visible.length === 1 ? visible[0] : undefined)
        if (p?.launch) {
          window.open(p.launch, "_blank", "noopener,noreferrer")
          start()
        } else if (p) {
          showDetails(p)
          start()
        } else setMessage("Use run followed by a project name.")
        return
      }
      case "theme": {
        const name = themes.find(t => t.toLowerCase() === filter.value)
        if (!name) { setMessage("Choose a theme — phosphor, amber or ice."); return }
        switchTheme(name)
        break
      }
      case "help": help.current?.showModal(); break
      case "random": random(); break
      case "explore": start(); break
      case "saved": start(true); break
      case "search": setQuery(filter.value); return
    }
    setQuery("")
  }

  function bookmark(p: Project) {
    const active = saved.includes(p.id)
    return <button className="icon bookmark" onClick={() => save(p.id)}
      aria-label={(active ? "Unsave " : "Save ") + p.name} aria-pressed={active}>
      <Bookmark size={17} fill={active ? "currentColor" : "none"}/>
    </button>
  }

  function actions(p: Project, inDialog = false) {
    return <div className="actions flex items-center">
      <a className="source" target="_blank" rel="noopener noreferrer" href={source(p)}
        aria-label={"View " + p.name + " source on " + forge(p)}><CodeXml size={17}/> Source</a>
      {p.launch ? <a className="run" target="_blank" rel="noopener noreferrer" href={p.launch}
        aria-label={"Run " + p.name + " in a new tab"}><Play size={14} fill="currentColor"/> Run</a>
        : !inDialog && <button className="run" onClick={() => showDetails(p)}>Details <ChevronRight size={15}/></button>}
    </div>
  }

  return <>
    <header>
      <div className="wrap top flex items-center">
        <a className="logo flex items-center" href="/" aria-label="Repo Arcade home">
          <i className="terminal-mark" aria-hidden="true"/>
          <span>Repo<span>Arcade</span></span>
        </a>
        <nav className="flex" aria-label="Catalog">
          <button aria-pressed={!favorites} onClick={() => start()}><Grid2x2/> Explore</button>
          <button aria-pressed={favorites} onClick={() => start(true)}><Bookmark/> Saved{saved.length > 0 && <small>{saved.length}</small>}</button>
          <button onClick={random}><Shuffle/> Random</button>
        </nav>
        <div className="tools ml-auto flex items-center">
          <details ref={palette}>
            <summary aria-label={"Theme — " + theme}><span className="swatch"/><span>{theme}</span><ChevronDown size={15}/></summary>
            <div className="panel">
              {themes.map(t => <button key={t} data-theme={t} onClick={() => switchTheme(t)}>
                <span className="swatch"/>{t}{theme === t && <Check size={14}/>}
              </button>)}
              <button className="motion" onClick={() => {
                const next = paused ? "running" : "paused"
                document.documentElement.dataset.motion = next
                storeValue("motion",next)
                setPaused(!paused)
              }}>{paused ? <Play size={14}/> : <Pause size={14}/>}{paused ? "Resume scene" : "Pause scene"}</button>
            </div>
          </details>
          <button className="icon" title="Help and commands (?)" aria-label="Help and commands" onClick={() => help.current?.showModal()}><CircleHelp size={20}/></button>
        </div>
      </div>
    </header>
    <main>
      <div className="hero">
        <div className="scene" aria-hidden="true">{computer}</div>
        <div className="wrap hero-inner">
          <div className="intro">
            {children}
            <p>Try self-hosted projects right in your browser.</p>
            <form role="search" onSubmit={e => { e.preventDefault(); execute() }}>
              <ChevronRight strokeWidth={3} aria-hidden="true"/>
              <input type="text" ref={search} value={query} spellCheck={false} autoCorrect="off" autoComplete="off"
                aria-label="Search projects or type a command" placeholder="Search projects or type a command..."
                onChange={e => { setQuery(e.target.value); setMessage("") }}/>
              {query ? <button type="button" className="icon" aria-label="Clear search" onClick={() => {setQuery("");setMessage("");search.current?.focus()}}><X size={18}/></button>
                : <kbd>/</kbd>}
            </form>
          </div>
        </div>
      </div>

      <section className="wrap catalog" aria-label={favorites ? "Saved projects" : "Explore projects"}>
        <div className="toolbar flex items-center justify-between">
          <h2 className="flex items-center gap-3"><Terminal size={21}/>{favorites ? "Saved projects" : needle ? "Search results" : "All projects"} <small aria-live="polite">{visible.length}</small></h2>
          {projects.length > 0 && <div className="flex items-center gap-3 flex-wrap">
            <button className="trial-filter" aria-pressed={trials} onClick={()=>setTrials(!trials)}>
              <Play size={13} fill="currentColor"/> Trials only <span>{available.length}</span>
            </button>
            {categories.length > 2 && <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>
              {categories.map(c => <option key={c} value={c}>{c === "All" ? "All categories" : c}</option>)}
            </select>}
            <div className="layouts flex">
              <button className="icon" aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><Grid2x2 size={16}/></button>
              <button className="icon" aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><List size={17}/></button>
            </div>
          </div>}
          {!projects.length && <button className="help-link" onClick={() => help.current?.showModal()}><Command size={15}/> Commands</button>}
        </div>
        {message && <p className="message" role="status">{message}</p>}
        {visible.length ? <div className={list ? "cards rows" : "cards"}>
          {visible.slice(0,limit).map(p => <article key={p.id}>
            <button className="cover" onClick={() => showDetails(p)} aria-label={"About " + p.name}>
              {p.cover ? <img src={p.cover} alt=""/> : <ProjectArt project={p}/>}
            </button>
            {bookmark(p)}
            <div className="body">
              <div className="meta">{p.category} <span> / </span> {p.language} {p.pending&&<em>Pending</em>}</div>
              <h3><button onClick={() => showDetails(p)}>{p.name}<ArrowUpRight size={17}/></button></h3>
              <p>{p.summary}</p>
              {actions(p)}
            </div>
          </article>)}
        </div> : <div className="empty">
          {favorites ? <Bookmark/> : needle ? <Search/> : <Monitor/>}
          <h3>{favorites && !saved.length ? "No saved projects" : needle || favorites || category !== "All" ? "No matching projects" : "No builds yet"}</h3>
          <p>{favorites && !saved.length ? "Use the bookmark on a project to save it here." : needle || favorites || category !== "All" ? "Clear the filters to see all available projects." : "Projects will appear here when their builds are ready."}</p>
          {(favorites || needle || category !== "All") && <button className="run" onClick={()=>start()}><FolderOpen size={16}/> Explore all</button>}
        </div>}
        {visible.length>limit && <div className="more">
          <button className="trial-filter" onClick={()=>setLimit(limit+pageSize)}>Show {Math.min(pageSize,visible.length-limit)} more <ChevronDown size={16}/></button>
          <span>{limit} / {visible.length}</span>
        </div>}
      </section>
    </main>
    <footer className="wrap flex items-center justify-between">
      <span>Repo Arcade <span aria-hidden="true">_</span></span>
      <button onClick={() => help.current?.showModal()}><kbd>?</kbd> Keyboard shortcuts</button>
    </footer>
    <dialog ref={help} aria-labelledby="help-title" onClick={e => {if (e.target === help.current) help.current.close()}}>
      <div className="sheet">
        <button className="icon close" aria-label="Close commands" onClick={() => help.current?.close()}><X size={20}/></button>
        <h2 id="help-title"><Terminal/> Commands</h2>
        <p>Press <kbd>/</kbd> to focus the search bar. Type a command and press Enter.</p>
        <dl>{examples.map(([cmd,description]) => <div key={cmd}><dt>{cmd}</dt><dd>{description}</dd></div>)}</dl>
        <div className="shortcuts flex flex-wrap gap-4"><span><kbd>R</kbd> Random</span> <span><kbd>?</kbd> Help</span> <span><kbd>Esc</kbd> Close or reset</span></div>
      </div>
    </dialog>
    <dialog ref={info} aria-labelledby="details-title" onClose={()=>setPreview(undefined)} onClick={e => {if (e.target === info.current) info.current.close()}}>
      {preview && <div className="sheet">
        <button className="icon close" aria-label="Close project" onClick={() => info.current?.close()}><X size={20}/></button>
        <div className="meta">{preview.category} / {preview.version}</div>
        <h2 id="details-title">{preview.name}</h2>
        <p>{preview.summary}</p>
        {preview.tip && <p>{preview.tip}</p>}
        <div className="repo-line">
          <a href={repository(preview)} target="_blank" rel="noopener noreferrer"
            aria-label={"Open " + preview.repository + " on "+forge(preview)+" in a new tab"}>
            <span>{preview.host||"github.com"}/{preview.repository}</span><ArrowUpRight size={15} aria-hidden="true"/>
          </a>
          <code>{preview.revision.length===64?"sha256 ":"@ "}{preview.revision.slice(0,7)}</code>
        </div>
        {pilotNote ? <p className="pending" role="status">{pilotNote}</p> :
          !preview.launch && <p className="pending">{preview.pending||"Deployment pending"}</p>}
        <div className="detail-actions flex items-center gap-3">{bookmark(preview)}{actions(preview,true)}</div>
      </div>}
    </dialog>
  </>
}
