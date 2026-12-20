import {createHash} from "node:crypto"
import {createWriteStream} from "node:fs"
import {mkdtemp,rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pipeline} from "node:stream/promises"
import {setTimeout as sleep} from "node:timers/promises"

export const release={
  url:"https://github.com/Ray-lea/Argus/releases/download/v0.9.1/Argus_0.9.1_x64.exe",
  bytes:60072448,
  sha256:"5a31d747612d70aaa94b4ea3822defb1ca948f0c1aa236446dc56589cd53d541"
}

// Only the launcher contacts GitHub. Stream the portable release to a private
// scratch file and verify it before uploading anything to the offline guest.
export async function uploadArgus(machine,signal) {
  const dir=await mkdtemp(join(tmpdir(),"argus-"))
  const file=join(dir,"Argus.exe")
  try {
    const response=await fetch(release.url,{signal:AbortSignal.any([signal,AbortSignal.timeout(90_000)])})
    if(!response.ok || !response.body) throw Error("Argus download failed")
    const hash=createHash("sha256")
    let size=0
    await pipeline(response.body,async function* (stream) {
      for await(const chunk of stream){
        size+=chunk.length
        if(size>release.bytes)throw Error("Unexpected release size")
        hash.update(chunk)
        yield chunk
      }
    },createWriteStream(file,{mode:0o600,flags:"wx"}),{signal})
    if(size!==release.bytes || hash.digest("hex")!==release.sha256)throw Error("Invalid Argus release")
    signal.throwIfAborted()
    await machine.fs.uploadFile(file,"C:/Users/Public/Argus.exe",120)
  }finally{
    await rm(dir,{recursive:true,force:true})
  }
}

// Daytona runs commands in session zero. Start the app on the existing
// interactive console instead. This command never incorporates visitor data.
const launch="schtasks /create /TN ArcadeArgus /TR C:\\Users\\Public\\Argus.exe /SC ONCE /ST 00:00 /IT /RU Administrator /RL LIMITED /F && schtasks /run /TN ArcadeArgus"

export async function startArgus(s,upload=uploadArgus) {
  const {machine,abort:{signal}}=s
  if(machine.sandboxClass!=="windows")throw Error("Expected a Windows sandbox")
  await upload(machine,signal)
  signal.throwIfAborted()
  const {computerUse}=machine
  const result=await machine.process.executeCommand(launch,undefined,{},30)
  if(result.exitCode!==0)throw Error("Windows launch failed")
  let started=false
  for(let attempt=0;attempt<45;attempt++){
    signal.throwIfAborted()
    try{
      if(!started) {
        await computerUse.start()
        started=true
      }
      const {windows}=await computerUse.display.getWindows()
      if(windows.some(w=>w.title==="Argus" && w.width>400 && w.height>300)){
        const {displays}=await computerUse.display.getInfo()
        const screen=displays.find(d=>d.isActive && d.x===0 && d.y===0)
        if(screen && screen.width>0 && screen.height>0){
          await capture(computerUse)
          s.desktop={width:screen.width,height:screen.height}
          return
        }
      }
    }catch(error){
      if(![502,503,504].includes(error.statusCode))throw error
    }
    await sleep(1500,undefined,{signal})
  }
  throw Error("Argus did not open")
}

async function capture(desktop){
  const shot=await desktop.screenshot.takeCompressed({format:"jpeg",quality:82,showCursor:false})
  const image=Buffer.from(shot.screenshot,"base64")
  if(image.length>4_000_000||image[0]!==255||image[1]!==216)throw Error("Invalid screen frame")
  return image
}

// Translate a small set of UI events into typed SDK calls. No general
// execution, file, clipboard, or provider API is exposed to the browser.
const keys=new Set(["enter","escape","backspace","delete","tab","home","end","left","right","up","down","pageup","pagedown","f2","f5"])
const ctrlKeys=new Set([..."123456789afcxvzys","tab"])
export function desktopAction({width,height},{mouse,keyboard},input) {
  if(!input || typeof input!=="object")return
  const {type,x,y,toX,toY,key,text,button,amount,ctrl=false,shift=false}=input
  const inside=(a,b)=>Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<width&&b<height
  if(typeof ctrl!=="boolean" || typeof shift!=="boolean")return
  const mods=[...(ctrl?["ctrl"]:[]),...(shift?["shift"]:[])]
  if(type==="toggle")return ()=>keyboard.press("escape",["ctrl","alt"])
  if(type==="key" && (ctrl?ctrlKeys:keys).has(key))return ()=>keyboard.press(key,mods)
  if(type==="text" && typeof text==="string" && /^[^\p{Cc}]{1,100}$/u.test(text))
    return ()=>keyboard.type(text)
  if(!inside(x,y))return
  if(type==="click" && ["left","right"].includes(button))
    return ()=>mouse.click(x,y,button,false,undefined,mods)
  if(type==="move")return ()=>mouse.move(x,y)
  if(type==="drag" && inside(toX,toY))return ()=>mouse.drag(x,y,toX,toY,"left",mods)
  if(type==="scroll" && Number.isInteger(amount) && amount!==0 && Math.abs(amount)<=8)
    return ()=>mouse.scroll(x,y,amount>0?"down":"up",Math.abs(amount),mods)
}

export async function desktopRequest(s,req,res) {
  const desktop=s.desktop
  if(!desktop)return res.sendStatus(409)
  const device=s.machine.computerUse
  const frame=req.path==="/api/desktop/frame"
  const action=frame?()=>capture(device):desktopAction(desktop,device,req.body.input)
  if(!action)return res.sendStatus(400)
  const lane=frame?"frames":"inputs"
  const now=Date.now()
  const last=desktop[lane]
  if(last?.busy || now<last?.next)return res.sendStatus(429)
  desktop[lane]={busy:true,next:now+(frame?300:45)}
  try{
    const result=await action()
    if(s.ending||Date.now()>=s.deadline)return res.sendStatus(403)
    if(frame)res.type("image/jpeg").send(result)
    else res.sendStatus(204)
  }catch{
    res.sendStatus(502)
  }finally{
    desktop[lane].busy=false
  }
}
