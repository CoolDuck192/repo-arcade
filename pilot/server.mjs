import { Daytona } from "@daytonaio/sdk"
import { createApp } from "./app.mjs"
import { projects } from "./config.mjs"
import { shouldVerify, verifyRelease } from "./verify-release.mjs"
const origin = process.env.ARCADE_ORIGIN || process.env.RENDER_EXTERNAL_URL
const configured = process.env.DAYTONA_API_KEY && process.env.ARCADE_INVITE?.length >= 24
let client = null
const enabled=[]
if(configured){
  const probe = new Daytona({requestTimeoutMs:15000})
  await Promise.all(Object.entries(projects).map(async ([id,{snapshot}])=>{
    try {
      if((await probe.snapshot.get(snapshot)).state==="active") enabled.push(id)
      else console.warn(id,"snapshot unavailable")
    } catch(error){ console.warn(id,"snapshot check failed",error.statusCode||error.name) }
  }))
  if(enabled.length) client=new Daytona({requestTimeoutMs:370_000})
}
const {app,sessions} = createApp(client,{origin,invite:process.env.ARCADE_INVITE,enabled,
  elevenKey:process.env.ELEVENLABS_API_KEY?.trim(),
  budget:Number(process.env.ARCADE_TRIAL_LIMIT || 3)})
const timer = setInterval(()=>sessions.tick(),10_000)
const server = app.listen(Number(process.env.PORT || 10000),"0.0.0.0")
if(enabled.includes("gnm") && shouldVerify(process.env)){
  server.once("listening",async()=>{
    console.log("GNM release check started")
    const result=await verifyRelease(server,sessions,origin,process.env.ARCADE_INVITE).catch(()=>"failed")
    console.log("GNM release check",result)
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
