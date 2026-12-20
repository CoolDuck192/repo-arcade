import { Daytona } from "@daytonaio/sdk"
import { createApp } from "./app.mjs"
import { projects } from "./config.mjs"
import {companions} from "./images.mjs"
import { verificationTarget, verifyRelease } from "./verify-release.mjs"
const origin = process.env.ARCADE_ORIGIN || process.env.RENDER_EXTERNAL_URL
const configured = process.env.DAYTONA_API_KEY && process.env.ARCADE_INVITE?.length >= 24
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
const {app,sessions} = createApp(client,{origin,invite:process.env.ARCADE_INVITE,enabled,
  temporaryInvite:process.env.ARCADE_TEMP_INVITE,
  elevenKey:process.env.ELEVENLABS_API_KEY?.trim(),
  budget:Number(process.env.ARCADE_TRIAL_LIMIT || 20)})
const timer = setInterval(()=>sessions.tick(),10_000)
const server = app.listen(Number(process.env.PORT || 10000),"0.0.0.0")
const target=verificationTarget(process.env)
if(target && enabled.includes(target)){
  server.once("listening",async()=>{
    console.log(target,"release check started")
    const result=await verifyRelease(server,sessions,origin,process.env.ARCADE_INVITE,target).catch(()=>"failed")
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
