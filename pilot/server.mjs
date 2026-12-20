import { Daytona } from "@daytonaio/sdk"
import { createApp } from "./app.mjs"
const origin = process.env.ARCADE_ORIGIN || process.env.RENDER_EXTERNAL_URL
const configured = process.env.DAYTONA_API_KEY && process.env.ARCADE_INVITE?.length >= 24
const client = configured ? new Daytona({requestTimeoutMs:370_000}) : null
const {app,sessions} = createApp(client,{origin,invite:process.env.ARCADE_INVITE,
  budget:Number(process.env.ARCADE_TRIAL_LIMIT || 3)})
const timer = setInterval(()=>sessions.tick(),10_000)
const server = app.listen(Number(process.env.PORT || 10000),"0.0.0.0")
async function close() {
  clearInterval(timer)
  server.close()
  if(sessions.active) await sessions.end(sessions.active.id)
  process.exit(0)
}
process.once("SIGTERM",close)
process.once("SIGINT",close)
