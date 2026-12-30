import {studio} from "./studio.js"
import {desktop} from "./desktop.js"
const get=id=>document.getElementById(id)
const entry=get("entry"), frame=get("viewer"), panel=get("launch"), stop=get("end")
const statusLine=get("status"), start=get("start"), timer=get("timer")
let session, nextCheck, deadline, ticking, pending
let appWindow
const project=location.pathname.split("/")[2]
const config=await fetch("/trial-config?project="+encodeURIComponent(project)).then(r=>r.json()).catch(()=>({}))
const guides={
  fider:"Use a fictional email. To read the temporary confirmation message, open /mail/ in the same app tab. Outbound mail is disabled.",
  flarum:"Choose Sign Up to try the forum or use the default flarum username and flarum password.",
  freescout:"Use the temporary administrator login shown in this tab. Outgoing mail is disabled.",
  pydio:"Explore the installation wizard with the temporary MySQL details shown here. The trial is limited to setup.",
  forgejo:"Choose SQLite3 in the setup form. Leave external integrations off and create a temporary administrator.",
  gitea:"Choose SQLite3 in the setup form. Leave optional integrations off and create a temporary administrator.",
  freshrss:"Select SQLite and create a temporary reader account. External feeds cannot be fetched in this trial.",
  mediawiki:"Select the setup link and use SQLite. The installer can generate a configuration file. Uploading server files is disabled.",
  nextcloud:"Create an administrator and use SQLite. Skip recommended apps and use only sample files.",
  gonic:"Sign in with admin and admin. The music library starts empty.",
  ghost:"Open /ghost in the app tab to set up your temporary blog.",
  shiori:"Use the initial account shiori with password gopher to explore the library.",
  joplin:"Sign in with the initial account admin@localhost and password admin. This is a temporary Joplin Server for personal, noncommercial use.",
  grocy:"Sign in with admin and admin. Add a product to your pantry.",
  bookstack:"Sign in with admin@admin.com and password password. Create a book and add a page.",
  "tt-rss":"Use the temporary account shown after opening the reader. External feeds are blocked.",
  traggo:"Use the default admin account and admin password to create a time entry.",
  shlink:"Add a server in the web client. Use the temporary user value as the server URL and the password as the API key.",
  roundcube:"Explore the login interface. No external mailbox or mail delivery is connected.",
  poznote:"Sign in with the temporary defaults shown on the login screen. Create a note and organize it into a folder.",
  churchcrm:"Use the temporary MySQL settings listed here after opening the installer. Use fictional records only.",
  suitecrm:"Use the temporary MySQL settings shown here after opening the installer. Use an existing database user and skip email setup.",
  mautic:"Use the temporary MySQL settings shown here after opening the installer. Leave outbound campaigns disabled.",
  "paperless-ngx":"Use the temporary account to explore the document manager. Background OCR is unavailable.",
  "wiki-js":"Use only fictional details in setup. This workspace is discarded when the trial ends.",
  "rocket-chat":"Set up a temporary admin account. External registration and cloud services are unavailable.",
  opengym:"Create a disposable profile. Avoid saving a permanent passkey on this temporary domain.",
  wallabag:"Use the Register link to create a throwaway user. Remote sites are unavailable from the sandbox.",
  "code-server":"Use the temporary password shown here after opening the editor. Try creating a local file and editing it.",
  gotify:"The temporary login is shown here after you open the app.",
  "open-webui":"Explore the interface and settings. No language model or external AI provider is connected.",
  opentodo:"Use the temporary password shown here as the setup token.",
  kan:"Choose Sign up and use an email and password. Magic links are unavailable.",
  matomo:"Explore the setup wizard with a temporary database. Do not connect a real website.",
  "uptime-kuma":"Create an account and explore the monitor settings. Remote network checks are disabled.",
  wordpress:"Choose a language, name the site and set a temporary administrator password. Use fictional contact details.",
  "pocket-id":"This trial uses a temporary domain. Avoid adding a permanent passkey to your personal devices.",
  vaultwarden:"Use fictional credentials. Never import a real vault.",
  n8n:"Create a temporary owner account and try a manual workflow using sample data.",
  umami:"Use the initial account admin and password umami. Use a fictional website."
}
const meta={
  "libredesk":{name:"LibreDesk",repo:"abhinavxd/libredesk",loading:"Installing LibreDesk and starting its private database…",
    intro:"Set up a help desk, manage contacts and organize support tickets. Try adding a sample contact, creating an inbox and configuring rules. External email delivery is off.",
    guide:"Open LibreDesk, then return here for the temporary password. Enter System in the Email field."},
  "serverbox":{name:"ServerBox",repo:"lollipopkit/ServerBox",loading:"Starting the monitoring agent…",
    intro:"Watch live system metrics in the ServerBox Monitor web panel. Explore CPU, memory, storage and process activity on the sandbox. This desktop trial is read-only. SSH, files, terminals and remote administration are disabled.",
    guide:"Open ServerBox, then return here for the temporary password. Sign in to view the live dashboard."},
  "dozzle":{name:"Dozzle",repo:"amir20/dozzle",loading:"Connecting Dozzle to the sample log streams…",
    intro:"Follow, search and filter live logs from three sample services. Switch to image-worker or edge-cache to compare streams. Dozzle reads sample processes through a local adapter. Docker hosts, shell access and container actions are disabled.",
    guide:"Choose arcade-api and search for warn. More entries appear every second. Switch to image-worker to compare logs."},
  "kin":{name:"Kin",repo:"mantrakp04/kin",loading:"Preparing the sample contacts and events…",
    intro:"Try a desktop adaptation of Kin with sample contacts. It runs Kin’s Convex functions in memory. Phone sync, AI, purchases and outbound notifications are off.",
    guide:"RSVP to Leo’s launch party, select a friend on the graph and save a reminder to catch up."},
  "live2d-forge":{name:"Live2D Forge",repo:"pengx17/live2d-forge",loading:"Unpacking the stage, voice clips and Celeste model…",
    intro:"Explore Celeste’s lighting and lip-sync on the Live2D Forge web stage. Use a WebGPU-capable desktop browser. Desktop model generation, camera tracking and live AI chat are unavailable.",
    guide:"Drag the lantern, choose a scene and play the English or Chinese voice sample. Open More to try a nod or blink."},
  "proof-of-humanity":{name:"Proof of Humanity",repo:"soflomart/proof-of-humanity",cover:"web4",
    loading:"Starting Web4 and creating your private feed…",
    intro:"Search the web as it stood on November 29, 2022. The first search asks you to tap eight times. Archive providers receive search terms and addresses. Web4 checks tap timing and how you type a post. Posts disappear when this trial ends.",
    guide:"Choose Search and complete the eight-tap check. Try spacejam.com in Old web, or type a short post in Write and check your private Human feed. Some archived pages may load slowly or be unavailable."},
  argus:{name:"Argus",repo:"Ray-lea/Argus",cover:"argus",loading:"Verifying Argus and opening the Windows desktop…",
    intro:"Explore all nine pages of Argus on a private Windows machine. Try searching for a process, checking CPU history or editing startup settings. This portable build runs offline with virtual hardware."},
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
}[project]||{...config.meta,name:config.meta?.name||"Private trial",repo:config.meta?.repo||"",
  intro:(config.meta?.intro||"")+" This free trial is for noncommercial use. External integrations and email delivery are disabled.",
  loading:"Starting the application and preparing its data…",
  guide:guides[project]||"Follow the first-run steps if prompted. Use a fictional address and a throwaway password. Any temporary login appears here after opening the app."}
document.title=meta.name+" · Repo Arcade"
get("name").textContent=meta.name
get("slug").textContent="> "+meta.repo.toUpperCase()+" • FREE TRIAL"
if(meta.cover)get("cover").src="/covers/"+meta.cover+".svg"
else get("cover").hidden=true
get("intro").textContent=meta.intro
for(const link of document.querySelectorAll(".source")){
  const host=meta.host||"github.com"
  link.href="https://"+host+"/"+meta.repo
  link.textContent=host+"/"+meta.repo+" ↗"
}
panel.hidden=false
const minutes=Number.isInteger(config.minutes)&&config.minutes>0?config.minutes:10
get("minutes").textContent=minutes
if(meta.detached)get("cleanup").textContent="This app runs in an isolated tab, so closing it cannot be noticed here. Return to this tab and select End session, or close this tab, to delete the sandbox. The "+minutes+"-minute limit still applies."

async function post(method, value){
  const r=await fetch("/api/"+method, {method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(value),signal:AbortSignal.timeout(12000)})
  if(r.status===429) throw Error("Many people are starting trials right now. Try again in a minute.")
  if(r.status===403) throw Error("This page is out of date. Reload it and try again.")
  if(!r.ok) throw Error("The launcher is unavailable. Try again later.")
  return r.json()
}
function reset(message){
  clearTimeout(nextCheck)
  clearInterval(ticking)
  // Forget the old clock. Otherwise a second session in this tab never starts its countdown,
  // and with it the check that ends the session when the app tab closes.
  ticking=null
  deadline=null
  session=null
  studio.close()
  desktop.close()
  if(appWindow&&!appWindow.closed) appWindow.close()
  appWindow=null
  get("native").hidden=true
  get("credentials").textContent=""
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
  if(appWindow?.closed&&!meta.detached) return end("App tab closed. Your sandbox is being deleted.")
  const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  timer.textContent=Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")
  if(!remaining) end("Time is up. Your session has ended and its sandbox is being deleted. You can close the app tab.")
}
async function poll(id, first=false){
  if(pending===id) return
  pending=id
  try {
    const data=await post(first?"start":"status",{id,project})
    if(session!==id) return
    if(["busy","limit","ending","ended","failed"].includes(data.state)){
      reset(({busy:"Another trial is running. Only one runs at a time, so try again in a few minutes.",
        limit:"Today\u2019s free trials are used up. Try again tomorrow.",
        failed:meta.name+" could not start.",ending:"The previous session is closing."})[data.state]||"Session ended. You can start a fresh trial.")
      return
    }
    if(data.state==="ready"){
      // The countdown starts when the app is ready, not while the machine is starting.
      deadline=Date.now()+data.seconds*1000
      if(!ticking) {draw(); ticking=setInterval(draw,1000)}
      if(!panel.hidden) {
        panel.hidden=true
        if(project==="voicestudio") studio.open(id,config)
        else if(project==="argus") desktop.open(id,end)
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
    } else {
      timer.textContent="Starting…"
      statusLine.textContent=(data.state==="loading"?meta.loading:
        data.waited>20?"Preparing a fresh machine. A first launch can take several minutes.":"Starting a private sandbox…")+
        " Your "+minutes+" minutes begin when the app is ready."
    }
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
    const {url,login}=await post("open",{id})
    if(session!==id || child.closed) return
    if(new URL(url).protocol!=="https:") throw Error("Invalid link")
    if(login)get("credentials").textContent=(login.database?"MySQL host "+login.host+"\nDatabase "+login.database+"\n":"")+
      (login.user?"Temporary user "+login.user+"\n":"")+"Temporary password "+login.password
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
// Closing or leaving this tab deletes the sandbox. A beacon survives the page; if the browser
// refuses it, a keepalive request is the second attempt. The server's idle cleanup is the third.
window.addEventListener("pagehide",()=>{
  if(!session) return
  const body=JSON.stringify({id:session})
  let sent=false
  try { sent=navigator.sendBeacon("/api/end",new Blob([body],{type:"application/json"})) } catch { /* fall through */ }
  if(!sent) fetch("/api/end",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:true}).catch(()=>{})
  reset("Session closed.")
})
function configure(data){
  if(!data.configured || data.project!==project){
    entry.hidden=true
    statusLine.textContent="Trials are switched off right now. No session has started."
    return
  }
  if(project==="voicestudio") get("intro").textContent+=data.speech?
    " Generate a line with ElevenLabs or use the sample chime.":" Sample audio only. Speech generation is turned off."
  start.disabled=false
}
configure(config)
