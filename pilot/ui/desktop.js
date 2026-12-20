const byId=id=>document.getElementById(id)
const screen=byId("screen"), connection=byId("connection")
const pages=[
  ["Processes","Search for Argus or right-click a process to explore its options."],
  ["Performance","Choose CPU, memory, disk or Ethernet to see live graphs."],
  ["Services","Filter Windows services by name or status."],
  ["Startup","Inspect apps and scheduled tasks that run at sign-in."],
  ["Connections","Search for a port and double-click to find its process."],
  ["History","Select a point on the chart to see the busiest processes."],
  ["Components","Try the desktop and taskbar monitors."],
  ["Settings","Explore themes, shortcuts, app rules and AI access."],
  ["About","Read the release notes and view diagnostics."]
]
const special={Enter:"enter",Escape:"escape",Tab:"tab",Backspace:"backspace",Delete:"delete",
  Home:"home",End:"end",ArrowLeft:"left",ArrowRight:"right",ArrowDown:"down",ArrowUp:"up",
  PageDown:"pagedown",PageUp:"pageup",F2:"f2",F5:"f5"}
const mods=e=>({ctrl:e.ctrlKey,shift:e.shiftKey})
const wait=ms=>new Promise(done=>setTimeout(done,ms))

// The image is letterboxed in both the inline and full-screen viewer.
function point(event){
  const rect=screen.getBoundingClientRect()
  const scale=Math.min(rect.width/screen.width,rect.height/screen.height)
  const x=Math.floor((event.clientX-rect.left-rect.width/2)/scale+screen.width/2)
  const y=Math.floor((event.clientY-rect.top-rect.height/2)/scale+screen.height/2)
  return x>=0 && x<screen.width && y>=0 && y<screen.height?{x,y}:null
}

let closeViewer
export const desktop={
  close(){ closeViewer?.(); closeViewer=null },
  open(id,end){
    desktop.close()
    const controller=new AbortController()
    const {signal}=controller
    const on=(element,type,fn)=>element.addEventListener(type,fn,{signal})
    const post=(path,body)=>fetch("/api/desktop/"+path,{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({id,...body}),signal:AbortSignal.any([signal,AbortSignal.timeout(9000)])
    })
    const canvas=screen.getContext("2d",{alpha:false})
    let frameTimer,hoverTimer,reading=false,failures=0,activeUntil=0,ready=false
    let lastFrame=0,pointer,sending=false
    const queue=[]
    function schedule(delay=0){
      clearTimeout(frameTimer)
      if(!signal.aborted && !document.hidden && !reading)
        frameTimer=setTimeout(read,Math.max(delay,lastFrame+340-Date.now()))
    }
    async function read(){
      reading=true
      lastFrame=Date.now()
      try{
        const response=await post("frame")
        if(signal.aborted)return
        if(response.status===403)return end("Your desktop session has ended.")
        if(response.status===429)return
        if(!response.ok)throw Error("Frame unavailable")
        const bitmap=await createImageBitmap(await response.blob())
        try{
          if(signal.aborted)return
          if(screen.width!==bitmap.width||screen.height!==bitmap.height){
            screen.width=bitmap.width
            screen.height=bitmap.height
          }
          canvas.drawImage(bitmap,0,0)
          ready=true
          failures=0
          connection.textContent=""
        }finally{bitmap.close()}
      }catch{
        if(signal.aborted)return
        connection.textContent="Reconnecting to Windows…"
        if(++failures>=6)end("The Windows desktop disconnected. Please start a fresh session.")
      }finally{
        reading=false
        schedule(failures?1500:Date.now()<activeUntil?50:850)
      }
    }

    // Preserve the order of clicks and keystrokes even on a slow network.
    // Do not replay an input that may have already reached Windows.
    async function send(){
      sending=true
      while(queue.length&&!signal.aborted){
        const input=queue.shift()
        try{
          const response=await post("input",{input})
          if(signal.aborted)return
          if(response.status===403)return end("Your desktop session has ended.")
          if(!response.ok)throw Error("Input unavailable")
          activeUntil=Date.now()+1300
          schedule(65)
        }catch{
          if(signal.aborted)return
          connection.textContent="Input interrupted. Check the desktop before trying again."
          queue.length=0
        }
        await wait(60)
      }
      sending=false
    }
    function enqueue(input){
      if(!ready||signal.aborted)return
      const tail=queue.at(-1)
      if(input.type==="text" && tail?.type==="text" && tail.text.length<96)tail.text+=input.text
      else if(input.type==="scroll" && tail?.type==="scroll" && tail.amount*input.amount>0)
        tail.amount=Math.max(-8,Math.min(8,tail.amount+input.amount))
      else if(queue.length<32)queue.push(input)
      if(!sending)void send()
    }
    const jump=byId("jump")
    jump.replaceChildren()
    for(const [i,[name,title]] of pages.entries()){
      const button=document.createElement("button"),number=document.createElement("span")
      number.textContent="0"+(i+1)
      number.setAttribute("aria-hidden","true")
      button.append(number,name)
      button.setAttribute("aria-label",name)
      button.title=title
      on(button,"click",()=>{
        screen.focus()
        enqueue({type:"key",key:String(i+1),ctrl:true})
      })
      jump.append(button)
    }
    on(byId("toggle-app"),"click",()=>{screen.focus();enqueue({type:"toggle"})})
    byId("fullscreen").hidden=!document.fullscreenEnabled
    on(byId("fullscreen"),"click",()=>{
      screen.focus()
      screen.requestFullscreen().catch(()=>{connection.textContent="Full screen unavailable."})
    })
    on(screen,"contextmenu",e=>e.preventDefault())
    on(screen,"pointerdown",e=>{
      clearTimeout(hoverTimer)
      const start=point(e)
      if(!start || ![0,2].includes(e.button))return
      screen.focus()
      screen.setPointerCapture(e.pointerId)
      pointer={...start,...mods(e),button:e.button===2?"right":"left"}
    })
    on(screen,"pointercancel",()=>{pointer=null})
    on(screen,"pointerup",e=>{
      const from=pointer,to=point(e)
      pointer=null
      if(!from||!to)return
      if(Math.hypot(from.x-to.x,from.y-to.y)>4){
        enqueue({...from,type:"drag",toX:to.x,toY:to.y})
      }else{
        // Send each release once. Windows handles consecutive clicks.
        enqueue({...from,type:"click"})
      }
    })
    on(screen,"pointermove",e=>{
      clearTimeout(hoverTimer)
      const p=point(e)
      if(!pointer&&p)hoverTimer=setTimeout(()=>enqueue({type:"move",...p}),180)
    })
    on(screen,"pointerleave",()=>clearTimeout(hoverTimer))
    on(screen,"wheel",e=>{
      e.preventDefault()
      const p=point(e)
      if(p&&e.deltaY)enqueue({type:"scroll",...p,...mods(e),amount:Math.sign(e.deltaY)})
    })
    on(screen,"keydown",e=>{
      if(e.altKey||e.metaKey||e.isComposing)return
      const key=e.ctrlKey?e.key.toLowerCase():special[e.key]
      if(e.ctrlKey&&!/^(?:[1-9afcxvzys]|tab)$/.test(key))return
      if(key)enqueue({type:"key",key,...mods(e)})
      else if([...e.key].length===1)enqueue({type:"text",text:e.key})
      else return
      e.preventDefault()
    })
    on(document,"visibilitychange",()=>schedule())
    closeViewer=()=>{
      controller.abort()
      clearTimeout(hoverTimer)
      clearTimeout(frameTimer)
      canvas.clearRect(0,0,screen.width,screen.height)
      byId("desktop").hidden=true
      if(document.fullscreenElement===screen)document.exitFullscreen().catch(()=>{})
    }
    byId("desktop").hidden=false
    connection.textContent="Connecting to the desktop…"
    schedule()
  }
}
