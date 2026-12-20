import { randomUUID } from "node:crypto"
import { idleMinutes, ttlMinutes, trialConfig, port } from "./config.mjs"

const minute = 60_000
const coldLimit = 440_000
const run = "bash /home/daytona/arcade/start.sh > /tmp/arcade.log 2>&1 &"
const ready = "for count in $(seq 1 90); do curl -fsS -o /dev/null http://127.0.0.1:8000/mesh && exit 0; sleep 0.5; done; exit 1"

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

  start(id) {
    if(this.active) return this.active.id===id ? this.info(id) : {state:"busy"}
    if(this.remaining < 1) return {state:"limit"}
    const now = this.clock()
    this.remaining--
    const s = {id, name:"repo-arcade-gnm-" + randomUUID(), state:"preparing",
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
    const machine = s.machine = await this.client.create({...trialConfig, name:s.name}, {timeout:360})
    if(s.ending) return
    if(machine.public || machine.autoDeleteInterval !== 0 || !machine.autoDestroyAt || !machine.networkBlockAll) {
      throw Error("Trial isolation unavailable")
    }
    s.deadline = Math.min(s.deadline, Date.parse(machine.autoDestroyAt))
    if(!Number.isFinite(s.deadline)) throw Error("Missing expiry")
    s.state = "loading"
    const start = await machine.process.executeCommand(run,undefined,{},10)
    if(start.exitCode !== 0) throw Error("Failed start")
    if(s.ending) return
    const probe = await machine.process.executeCommand(ready,undefined,{},65)
    if(probe.exitCode !== 0) throw Error("Model unavailable")
    if(s.ending) return
    s.preview = await machine.getSignedPreviewUrl(port, Math.max(1, Math.floor((s.deadline - this.clock())/1000)))
    if(new URL(s.preview.url).protocol !== "https:") throw Error("Unexpected preview transport")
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
      if(s.preview?.token) await s.machine.expireSignedPreviewUrl(port, s.preview.token).catch(()=>{})
      try { await s.machine.delete(60,true) }
      catch(error) { if(error.statusCode !== 404) throw error }
    }
    if(this.active === s) this.active = null
  }

  async end(id) {
    const s = this.active
    if(!s || s.id!==id) return
    s.ending = true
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
