import {studio} from "./studio.js"
const get=id=>document.getElementById(id)
const entry=get("entry"), frame=get("viewer"), panel=get("launch"), stop=get("end")
const statusLine=get("status"), start=get("start"), timer=get("timer")
let session, nextCheck, deadline, ticking, pending
let appWindow
const project=location.pathname.split("/")[2]
const meta={
  gnm:{name:"GNM Head",repo:"google/GNM",cover:"gnm",loading:"Loading the GNM model…",
    intro:"Explore a 3D head in a private Daytona session. Try changing its expression, then drag the model to see it from another angle."},
  voicestudio:{name:"VoiceStudio",repo:"debpalash/VoiceStudio",cover:"voice",loading:"Starting VoiceStudio…",
    intro:"Process a short audio clip with VoiceStudio, compare peak levels and download your favorite take from the gallery."},
  immich:{name:"Immich",repo:"immich-app/immich",cover:"immich",loading:"Preparing your photo library…",
    intro:"Try a fresh Immich library. Upload a few sample images and organize your first album. Machine learning is off for this trial.",
    guide:"Select Getting Started and create a temporary admin with a fictional email and a new throwaway password. Skip optional services. Upload sample images to create an album."},
  twenty:{name:"Twenty",repo:"twentyhq/twenty",cover:"twenty",loading:"Building your CRM database. This can take a few minutes…",
    intro:"Set up a disposable sales workspace in Twenty. Add a company, a contact and a deal. The first launch takes a few minutes.",
    guide:"Choose Continue with Email and create a temporary account with a fictional address and throwaway password. Skip the email and calendar connections. Create a company and a deal."}
}[project]
document.title=meta.name+" · Repo Arcade"
get("name").textContent=meta.name
get("slug").textContent="> "+meta.repo.toUpperCase()+" • PILOT"
get("cover").src="/covers/"+meta.cover+".svg"
get("intro").textContent=meta.intro
for(const link of document.querySelectorAll(".source")){
  link.href="https://github.com/"+meta.repo
  link.textContent="github.com/"+meta.repo+" ↗"
}
panel.hidden=false
let config

async function post(method, value){
  const r=await fetch("/api/"+method, {method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(value),signal:AbortSignal.timeout(12000)})
  if(r.status===403) throw Error("Check your invite code and try again.")
  if(!r.ok) throw Error("The launcher is unavailable. Try again later.")
  return r.json()
}
function reset(message){
  clearTimeout(nextCheck)
  clearInterval(ticking)
  session=null
  studio.close()
  if(appWindow&&!appWindow.closed) appWindow.close()
  appWindow=null
  get("native").hidden=true
  frame.hidden=stop.hidden=true
  frame.removeAttribute("src")
  panel.hidden=entry.hidden=false
  timer.textContent=""
  statusLine.textContent=message
  start.disabled=false
}
function end(message){
  const id=session
  reset(message)
  if(id) post("end",{id}).catch(()=>{ statusLine.textContent="Disconnected. Automatic session cleanup is enabled." })
}
function draw(){
  if(appWindow?.closed) return end("App tab closed. Your sandbox is being deleted.")
  const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  timer.textContent=Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")
  if(!remaining) end("Time is up. Your session has ended.")
}
async function poll(id, first=false){
  if(pending===id) return
  pending=id
  try {
    const data=await post(first?"start":"status",{id,project,invite:first?get("invite").value:undefined})
    if(session!==id) return
    if(["busy","limit","ending","ended","failed"].includes(data.state)){
      reset(({busy:"Another trial is running. Try again shortly.",limit:"The pilot has reached its launch limit.",
        failed:meta.name+" could not start.",ending:"The previous session is closing."})[data.state]||"Session ended. You can start a fresh trial.")
      return
    }
    deadline=Date.now()+data.seconds*1000
    if(!ticking) {draw(); ticking=setInterval(draw,1000)}
    if(data.state==="ready"){
      if(!panel.hidden) {
        panel.hidden=true
        if(project==="voicestudio") studio.open(id,config)
        else if(meta.guide){
          get("app-name").textContent=meta.name
          get("guide").textContent=meta.guide
          get("open").textContent="Open "+meta.name+" ↗"
          get("open").disabled=false
          get("app-status").textContent=""
          get("native").hidden=false
        }else {
          frame.src="/play"
          frame.hidden=false
        }
      }
    } else statusLine.textContent=data.state==="loading"?meta.loading:
      data.seconds<1780?"Preparing a fresh machine. A first launch can take several minutes.":"Starting a private sandbox…"
    if(!document.hidden || appWindow) nextCheck=setTimeout(()=>poll(id),data.state==="ready"?25000:1800)
  } catch(error) {
    if(session===id) end(error.message)
  } finally {
    if(pending===id) pending=null
  }
}

entry.onsubmit=e=>{
  e.preventDefault()
  if(session) return
  session=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("")
  entry.hidden=true
  stop.hidden=false
  statusLine.textContent="Requesting a session…"
  poll(session,true)
}
stop.onclick=()=>end("Session closed. Your sandbox is being deleted.")
get("open").onclick=async ()=>{
  const id=session
  if(!id||appWindow) return
  const child=window.open("about:blank","_blank")
  if(!child){
    get("app-status").textContent="Allow this site to open a new tab, then try again."
    return
  }
  child.opener=null
  appWindow=child
  get("open").disabled=true
  try {
    const {url}=await post("open",{id})
    if(session!==id || child.closed) return
    if(new URL(url).protocol!=="https:") throw Error("Invalid link")
    child.location.replace(url)
    get("app-status").textContent=meta.name+" is open in a separate tab."
    clearTimeout(nextCheck)
    poll(id)
  } catch {
    child.close()
    if(session===id) end("The private link was unavailable. Please try again.")
  }
}
document.addEventListener("visibilitychange",()=>{
  clearTimeout(nextCheck)
  if((!document.hidden || appWindow) && session) poll(session)
})
window.addEventListener("pagehide",()=>{
  if(!session) return
  navigator.sendBeacon("/api/end",new Blob([JSON.stringify({id:session})],{type:"application/json"}))
  reset("Session closed.")
})
fetch("/trial-config?project="+encodeURIComponent(project)).then(r=>r.json()).then(data=>{
  if(!data.configured || data.project!==project){
    entry.hidden=true
    statusLine.textContent="The private pilot is awaiting activation. No session has started."
    return
  }
  config=data
  if(project==="voicestudio") get("intro").textContent+=data.speech?
    " Generate a line with ElevenLabs or use the sample chime.":" Sample audio only. Speech generation is turned off."
  get("invite-field").hidden=!data.invite
  get("invite").required=data.invite
  start.disabled=false
}).catch(()=>{statusLine.textContent="Could not reach the launcher."})
