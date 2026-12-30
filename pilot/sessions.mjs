import { randomUUID,randomBytes } from "node:crypto"
import {readFile} from "node:fs/promises"
import { idleMinutes, testMinutes, startMinutes, trialConfig, projects } from "./config.mjs"
import {imageRequest,isolation,launchImage,probeImage} from "./images.mjs"
import {startArgus} from "./argus.mjs"
import {uploadWeb4} from "./web4.mjs"
import {prepareExtra,containerRequest} from "./extras.mjs"

const minute = 60_000
const day = 24*60*minute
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
  constructor(client, {budget, clock = Date.now, limits = {}}) {
    this.client = client
    this.clock = clock
    this.budget = budget
    this.starts = []
    this.active = null
    this.idle = (limits.idleMinutes ?? idleMinutes)*minute
    this.test = (limits.testMinutes ?? testMinutes)*minute
    this.startup = (limits.startMinutes ?? startMinutes)*minute
  }

  // The countdown belongs to the test itself. While a machine starts, report how long the visitor has waited.
  info(id) {
    const s = this.active
    if(!s || s.id !== id) return {state:"ended"}
    if(s.ending) return {state:"ending"}
    const now = this.clock()
    if(s.state !== "ready") return {state:s.state, waited:Math.max(0,Math.floor((now - s.created)/1000))}
    return {state:s.state, seconds:Math.max(0,Math.ceil((s.deadline - now)/1000))}
  }

  start(id,project="gnm") {
    if(!Object.hasOwn(projects,project)) return {state:"failed"}
    if(this.active) return this.active.id===id && this.active.project===project ? this.info(id) : {state:"busy"}
    const now = this.clock()
    // The launch budget covers the last 24 hours, so a public launcher recovers by itself.
    this.starts = this.starts.filter(time => now - time < day)
    if(this.starts.length >= this.budget) return {state:"limit"}
    this.starts.push(now)
    const s = {id, project, abort:new AbortController(), takes:0, name:"repo-arcade-"+project+"-" + randomUUID().replaceAll("-","").slice(0,24), state:"preparing",
      lastSeen:now, created:now, deadline:now + this.startup + this.test, lastRefresh:now}
    this.active = s
    s.job = this.boot(s).catch(error => {
      console.warn("Trial startup failed",error.statusCode || error.name)
      s.state = "failed"
    }).finally(() => {
      if(s.state === "failed" || s.ending) void this.end(id)
    })
    return this.info(id)
  }

  // With one launcher and one trial at a time, a labelled machine that no session owns is a leftover
  // from a crash, a restart or a failed deletion. Delete it instead of waiting for the provider's deadline.
  async sweep() {
    if(this.active?.machine || this.active?.requested) return 0
    const leftovers = []
    for await (const machine of this.client.list({labels:trialConfig.labels})) {
      if(!["destroyed","destroying"].includes(machine.state)) leftovers.push(machine)
    }
    const results = await Promise.allSettled(leftovers.map(async vm => {
      try{await vm.delete(60,true)}
      catch(error){if(error.statusCode!==404)throw error}
    }))
    if(results.some(r => r.status==="rejected")) throw Error("Previous trial still present")
    return leftovers.length
  }

  async boot(s) {
    const removed = await this.sweep()
    if(removed) console.warn("Removed leftover trial machines:",removed)
    if(s.ending) return
    s.requested = true
    const def=projects[s.project]
    const opts={...trialConfig,name:s.name,labels:{...trialConfig.labels,project:s.project}}
    if(def.domainAllowList){
      delete opts.networkBlockAll
      opts.domainAllowList=def.domainAllowList
    }
    const request=def.dynamic?imageRequest(def):def.dockerfile?containerRequest(def):{snapshot:def.snapshot}
    const machine = s.machine = await this.client.create({...opts,...request}, {timeout:360})
    if(s.ending) return
    isolation(machine,def.domainAllowList)
    s.deadline = Math.min(s.deadline, Date.parse(machine.autoDestroyAt))
    if(!Number.isFinite(s.deadline)) throw Error("Missing expiry")
    s.state = "loading"
    if(def.desktop) await startArgus(s)
    else await this.bootWeb(s,machine,def,opts)
    if(s.ending) return
    // The ten minutes start here. A slow start never eats into the test.
    const now = this.clock()
    s.deadline = Math.min(s.deadline, now + this.test)
    s.state = "ready"
    s.lastRefresh = now
    this.tighten(s,now)
    console.log("Trial ready in",now-s.created,"ms")
  }

  // Move the provider's deadline to one minute after ours, so the machines are destroyed on time
  // even if this process is gone. Only ever shorten it. Our own deadline does not depend on this call.
  tighten(s,now) {
    const minutes = Math.ceil((s.deadline - now)/minute) + 1
    for(const vm of [s.machine,...(s.children||[])]) {
      if(typeof vm?.setTtl !== "function") continue
      const left = (Date.parse(vm.autoDestroyAt) - now)/minute
      if(Number.isFinite(left) && minutes >= left) continue
      Promise.resolve().then(() => vm.setTtl(minutes)).catch(error => {
        console.warn("Provider deadline unchanged",error?.statusCode || error?.name)
      })
    }
  }

  async bootWeb(s,machine,def,opts) {
    const {port}=def
    s.preview = await machine.getSignedPreviewUrl(port, Math.max(1, Math.floor((s.deadline - this.clock())/1000)))
    const address=new URL(s.preview.url)
    if(address.protocol!=="https:") throw Error("Unexpected preview transport")
    if(s.ending) return
    if(def.dynamic){
      await launchImage(this.client,s,def,opts)
      if(s.ending)return
      if(!await probeImage(s,def,["baserow","moodle"].includes(s.project)?290:135))throw Error("Application unavailable")
    }else await this.bootOriginal(s,machine,address,def)
  }

  async bootOriginal(s,machine,address,{command,port,check,extra,dockerfile}){
    const env=extra?await prepareExtra(s):environment(s,address)
    if(s.ending)return
    if(s.project==="proof-of-humanity"){
      await uploadWeb4(machine)
      if(s.ending)return
    }
    const run="( "+command+" ) > /tmp/arcade.log 2>&1 < /dev/null &"
    if(s.project==="immich"){
      const frame=await readFile(new URL("../deploy/daytona/immich/frame.cjs",import.meta.url))
      await machine.fs.uploadFile(frame,"/tmp/frame.cjs")
    }
    const start = await machine.process.executeCommand(run,undefined,env,10)
    if(start.exitCode !== 0) throw Error("Failed start")
    if(s.ending) return
    const probeUrl="http://127.0.0.1:"+port+check
    const ping=dockerfile
      ? "node -e \"fetch(\\\""+probeUrl+"\\\",{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1))\""
      : "curl -fsS --max-time 3 -o /dev/null "+probeUrl
    const ready="for count in $(seq 1 10); do "+ping+" && exit 0; sleep 1; done; exit 1"
    for(let attempt=1; ;attempt++){
      const probe = await machine.process.executeCommand(ready,undefined,{},45)
      if(s.ending) return
      if(probe.exitCode===0) break
      if(attempt>= (s.project==="twenty" ? 24 : 8)) throw Error("Application unavailable")
    }
  }

  touch(id) {
    const s = this.active
    if(s && s.id===id && !s.ending) {
      s.lastSeen = this.clock()
      if(s.machine && s.lastSeen - s.lastRefresh >= minute) {
        s.lastRefresh = s.lastSeen
        Promise.all([s.machine,...(s.children||[])].map(vm=>vm.refreshActivity())).catch(()=>{void this.end(id)})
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
    if(s.preview?.token)await s.machine.expireSignedPreviewUrl(projects[s.project].port,s.preview.token).catch(()=>{})
    const children=s.children||[]
    if(s.childNames?.length>children.length){
      const missing=s.childNames.slice(children.length)
      for await(const vm of this.client.list({labels:trialConfig.labels})){
        if(missing.includes(vm.name)) children.push(vm)
      }
    }
    const deletions=await Promise.allSettled([...children,s.machine].filter(Boolean).map(async vm=>{
      try{await vm.delete(60,true)}
      catch(error){if(error.statusCode!==404)throw error}
    }))
    const failure=deletions.find(r=>r.status==="rejected")
    if(failure)throw failure.reason
    delete s.login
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
    if(s.ending || now>=s.deadline || now-s.lastSeen>=this.idle ||
        (s.state!=="ready" && now-s.created>coldLimit)) return this.end(s.id)
  }
}
