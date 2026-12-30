import { Daytona } from "@daytonaio/sdk"
import { createApp } from "./app.mjs"
import { projects } from "./config.mjs"
import {companions} from "./images.mjs"
import { verificationTarget, verifyRelease } from "./verify-release.mjs"
const origin = process.env.ARCADE_ORIGIN || process.env.RENDER_EXTERNAL_URL
const configured = Boolean(process.env.DAYTONA_API_KEY)
let client = null
const enabled=[]
if(configured){
  const probe = new Daytona({requestTimeoutMs:15000})
  const required=Object.entries(projects).map(([id,def])=>[id,
    def.dynamic?[def.namedImage,...companions(def.profile).map(c=>c.snapshot)].filter(Boolean):[def.snapshot].filter(Boolean)])
  const snapshots=new Set()
  await Promise.all([...new Set(required.flatMap(([,names])=>names))].map(async name=>{
    try{
      if((await probe.snapshot.get(name)).state==="active") snapshots.add(name)
    }catch(error){console.warn(name,"snapshot check failed",error.statusCode||error.name)}
  }))
  if(snapshots.size)for(const [id,names] of required){
    if(names.every(name=>snapshots.has(name))) enabled.push(id)
  }
  if(enabled.length) client=new Daytona({requestTimeoutMs:370_000})
}
const {app,sessions} = createApp(client,{origin,enabled,
  elevenKey:process.env.ELEVENLABS_API_KEY?.trim(),
  budget:Number(process.env.ARCADE_TRIAL_LIMIT || 100)})
// A restart forgets the session it was serving. Remove any machine that restart left behind.
if(client) sessions.sweep().then(removed=>{ if(removed) console.warn("Removed leftover trial machines:",removed) })
  .catch(error=>console.warn("Leftover check failed",error.statusCode||error.name))
const timer = setInterval(()=>sessions.tick(),10_000)
const server = app.listen(Number(process.env.PORT || 10000),"0.0.0.0")
const target=verificationTarget(process.env)
if(target && enabled.includes(target)){
  server.once("listening",async()=>{
    console.log(target,"release check started")
    const result=await verifyRelease(server,sessions,origin,target).catch(()=>"failed")
    console.log(target,"release check",result)
  })
}
async function close() {
  clearInterval(timer)
  server.close()
  if(sessions.active) await sessions.end(sessions.active.id)
  process.exit(0)
}
process.once("SIGTERM",close)
process.once("SIGINT",close)
