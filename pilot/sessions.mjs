import { randomUUID,randomBytes } from "node:crypto"
import {readFile} from "node:fs/promises"
import { idleMinutes, ttlMinutes, trialConfig, projects } from "./config.mjs"

const minute = 60_000
const coldLimit = 440_000

function environment(s, address) {
  const secret=()=>randomBytes(32).toString("hex")
  if(s.project==="immich") return {DB_PASSWORD:secret()}
  if(s.project==="twenty") return {DB_PASSWORD:secret(),SERVER_URL:address.origin,ENCRYPTION_KEY:secret(),APP_SECRET:secret()}
  if(s.project==="voicestudio") return {
    OMNIVOICE_API_KEY:s.studioToken=randomBytes(32).toString("hex"),
    OMNIVOICE_ALLOWED_HOSTS:address.hostname+",127.0.0.1,localhost",
    OMNIVOICE_ALLOWED_ORIGINS:address.origin,
    OMNIVOICE_DATA_DIR:"/app/omnivoice_data", OMNIVOICE_ANALYTICS_DISABLED:"1",
    HF_HUB_OFFLINE:"1", OMP_NUM_THREADS:"2"
  }
  return {}
}

// One process, one simultaneous trial. All session identifiers are random bearer capabilities.
// Daytona enforces deletion even when this process restarts or the browser disappears.
export class Sessions {
  constructor(client, {budget, clock = Date.now}) {
    this.client = client
    this.clock = clock
    this.remaining = budget
    this.active = null
  }

  info(id) {
    const s = this.active
    if(!s || s.id !== id) return {state:"ended"}
    if(s.ending) return {state:"ending"}
    return {state:s.state, seconds:Math.max(0,Math.ceil((s.deadline - this.clock())/1000))}
  }

  start(id,project="gnm") {
    if(!Object.hasOwn(projects,project)) return {state:"failed"}
    if(this.active) return this.active.id===id && this.active.project===project ? this.info(id) : {state:"busy"}
    if(this.remaining < 1) return {state:"limit"}
    const now = this.clock()
    this.remaining--
    const s = {id, project, abort:new AbortController(), takes:0, name:"repo-arcade-"+project+"-" + randomUUID(), state:"preparing",
      lastSeen:now, created:now, deadline:now + ttlMinutes*minute, lastRefresh:now}
    this.active = s
    s.job = this.boot(s).catch(error => {
      console.warn("Trial startup failed",error.statusCode || error.name)
      s.state = "failed"
    }).finally(() => {
      if(s.state === "failed" || s.ending) void this.end(id)
    })
    return this.info(id)
  }

  async boot(s) {
    const existing = this.client.list({labels:trialConfig.labels})
    for await (const machine of existing) {
      if(!["destroyed","destroying"].includes(machine.state)) throw Error("Previous trial still present")
    }
    if(s.ending) return
    s.requested = true
    const {snapshot, port, command, check}=projects[s.project]
    const machine = s.machine = await this.client.create({...trialConfig, snapshot, name:s.name,
      labels:{...trialConfig.labels,project:s.project}}, {timeout:360})
    if(s.ending) return
    if(machine.public || machine.autoDeleteInterval !== 0 || !machine.autoDestroyAt || !machine.networkBlockAll) {
      throw Error("Trial isolation unavailable")
    }
    s.deadline = Math.min(s.deadline, Date.parse(machine.autoDestroyAt))
    if(!Number.isFinite(s.deadline)) throw Error("Missing expiry")
    s.state = "loading"
    s.preview = await machine.getSignedPreviewUrl(port, Math.max(1, Math.floor((s.deadline - this.clock())/1000)))
    const address=new URL(s.preview.url)
    if(address.protocol!=="https:") throw Error("Unexpected preview transport")
    if(s.ending) return
    const run="( "+command+" ) > /tmp/arcade.log 2>&1 < /dev/null &"
    if(s.project==="immich"){
      const frame=await readFile(new URL("../deploy/daytona/immich/frame.cjs",import.meta.url))
      await machine.fs.uploadFile(frame,"/tmp/frame.cjs")
    }
    const start = await machine.process.executeCommand(run,undefined,environment(s,address),10)
    if(start.exitCode !== 0) throw Error("Failed start")
    if(s.ending) return
    const ready="for count in $(seq 1 10); do curl -fsS --max-time 3 -o /dev/null http://127.0.0.1:"+port+check+" && exit 0; sleep 1; done; exit 1"
    for(let attempt=1; ;attempt++){
      const probe = await machine.process.executeCommand(ready,undefined,{},45)
      if(s.ending) return
      if(probe.exitCode===0) break
      if(attempt>= (s.project==="twenty" ? 24 : 8)) throw Error("Application unavailable")
    }
    if(s.ending) return
    s.state = "ready"
    s.lastRefresh = this.clock()
    console.log("Trial ready in",this.clock()-s.created,"ms")
  }

  touch(id) {
    const s = this.active
    if(s && s.id===id && !s.ending) {
      s.lastSeen = this.clock()
      if(s.state === "ready" && s.lastSeen - s.lastRefresh >= minute) {
        s.lastRefresh = s.lastSeen
        s.machine.refreshActivity().catch(() => { void this.end(id) })
      }
    }
    return this.info(id)
  }

  async dispose(s) {
    await s.job
    // A provider timeout can occur after creation. Recover only our exact attempt.
    if(!s.machine && s.requested) {
      for await(const machine of this.client.list({labels:trialConfig.labels, name:s.name})) {
        if(machine.name===s.name) s.machine = machine
      }
    }
    if(s.machine) {
      if(s.preview?.token) await s.machine.expireSignedPreviewUrl(projects[s.project].port, s.preview.token).catch(()=>{})
      try { await s.machine.delete(60,true) }
      catch(error) { if(error.statusCode !== 404) throw error }
    }
    if(this.active === s) this.active = null
  }

  async end(id) {
    const s = this.active
    if(!s || s.id!==id) return
    s.ending = true
    s.abort.abort()
    s.disposal ??= this.dispose(s).catch(error => {
      console.warn("Trial cleanup will retry",error.statusCode || error.name)
      s.disposal = null
    })
    await s.disposal
  }

  tick() {
    const s=this.active
    if(!s) return
    const now = this.clock()
    if(s.ending || now>=s.deadline || now-s.lastSeen>=idleMinutes*minute ||
        (s.state!=="ready" && now-s.created>coldLimit)) return this.end(s.id)
  }
}
