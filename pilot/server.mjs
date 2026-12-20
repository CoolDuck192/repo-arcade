import { Daytona } from "@daytonaio/sdk"
import { createApp } from "./app.mjs"
import { snapshot } from "./config.mjs"
import { shouldVerify, verifyRelease } from "./verify-release.mjs"
const origin = process.env.ARCADE_ORIGIN || process.env.RENDER_EXTERNAL_URL
const configured = process.env.DAYTONA_API_KEY && process.env.ARCADE_INVITE?.length >= 24
let client = null
if(configured){
  try {
    const probe = new Daytona({requestTimeoutMs:15000})
    const image = await probe.snapshot.get(snapshot)
    if(image.state==="active") client = new Daytona({requestTimeoutMs:370_000})
    else console.warn("Pilot snapshot is unavailable")
  } catch(error) {
    console.warn("Daytona snapshot check failed",error.statusCode || error.name)
  }
}
const {app,sessions} = createApp(client,{origin,invite:process.env.ARCADE_INVITE,
  budget:Number(process.env.ARCADE_TRIAL_LIMIT || 3)})
const timer = setInterval(()=>sessions.tick(),10_000)
const server = app.listen(Number(process.env.PORT || 10000),"0.0.0.0")
if(client && shouldVerify(process.env)){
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
