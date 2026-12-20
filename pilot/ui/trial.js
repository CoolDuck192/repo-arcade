const get=id=>document.getElementById(id)
const entry=get("entry"), frame=get("viewer"), panel=get("launch"), stop=get("end")
const statusLine=get("status"), start=get("start"), timer=get("timer")
let session, nextCheck, deadline, ticking, pending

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
  const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  timer.textContent=Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")
  if(!remaining) end("Time is up. Your session has ended.")
}
async function poll(id, first=false){
  if(pending===id) return
  pending=id
  try {
    const data=await post(first?"start":"status",{id,invite:first?get("invite").value:undefined})
    if(session!==id) return
    if(["busy","limit","ending","ended","failed"].includes(data.state)){
      reset(({busy:"Another trial is running. Try again shortly.",limit:"The pilot has reached its launch limit.",
        failed:"GNM could not start.",ending:"The previous session is closing."})[data.state]||"Session ended. You can start a fresh trial.")
      return
    }
    deadline=Date.now()+data.seconds*1000
    if(!ticking) {draw(); ticking=setInterval(draw,1000)}
    if(data.state==="ready"){
      if(frame.hidden) {
        panel.hidden=true
        frame.src="/play"
        frame.hidden=false
      }
    } else statusLine.textContent=data.state==="loading"?"Loading the GNM model…":
      data.seconds<1780?"Preparing a fresh machine. A first launch can take several minutes.":"Starting a private sandbox…"
    if(!document.hidden) nextCheck=setTimeout(()=>poll(id),data.state==="ready"?25000:1800)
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
document.addEventListener("visibilitychange",()=>{
  clearTimeout(nextCheck)
  if(!document.hidden && session) poll(session)
})
window.addEventListener("pagehide",()=>{
  if(!session) return
  navigator.sendBeacon("/api/end",new Blob([JSON.stringify({id:session})],{type:"application/json"}))
  reset("Session closed.")
})
fetch("/trial-config").then(r=>r.json()).then(data=>{
  if(!data.configured){
    entry.hidden=true
    statusLine.textContent="The private pilot is awaiting activation. No session has started."
    return
  }
  get("invite-field").hidden=!data.invite
  get("invite").required=data.invite
  start.disabled=false
}).catch(()=>{statusLine.textContent="Could not reach the launcher."})
