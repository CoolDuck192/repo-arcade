const get=id=>document.getElementById(id)
const form=get("mixer"), line=get("line"), peak=get("peak"), submit=get("render")
const message=get("result"), clips=get("clips"), urls=[]
let active, speechLeft, samplesLeft, busy

function update(){
  const speech=form.elements.mode.value==="speech"
  get("speech").hidden=!speech
  get("chars").textContent=line.value.length+" / "+line.maxLength
  const remaining=speech?speechLeft:samplesLeft
  const label=speech?"Generate speech":"Process sample"
  submit.textContent=busy?"Processing…":label+" · "+remaining+" left"
  submit.disabled=busy || !remaining || (speech && !line.value.trim())
  for(const field of form.querySelectorAll("input,select,textarea")) field.disabled=busy
}
function addClip(wav,level,speech) {
  const url=URL.createObjectURL(wav)
  urls.push(url)
  const row=document.createElement("article"), name=document.createElement("b")
  const player=document.createElement("audio"), save=document.createElement("a")
  name.textContent=(speech?"George":"Arcade chime")+" · "+level+" dBFS"
  player.controls=true
  player.src=url
  player.setAttribute("aria-label",name.textContent)
  save.href=url
  save.download="repo-arcade-take-"+urls.length+".wav"
  save.textContent="Download WAV ↓"
  row.append(name,save,player)
  clips.prepend(row)
  get("empty").hidden=true
}
form.oninput=update
form.onsubmit=async event=>{
  event.preventDefault()
  if(busy || !active || submit.disabled) return
  const {id,abort}=active
  const mode=form.elements.mode.value, level=Number(peak.value)
  const speech=mode==="speech"
  busy=true
  update()
  message.textContent=speech?"Generating speech and mastering audio…":"Processing in VoiceStudio…"
  try{
    const r=await fetch("/api/voice",{method:"POST",headers:{"Content-Type":"application/json"},
      signal:AbortSignal.any([abort.signal,AbortSignal.timeout(62000)]),
      body:JSON.stringify({id,mode,level,text:speech?line.value.trim():undefined})})
    if(active?.id!==id) return
    if(r.headers.has("X-Takes-Left")) speechLeft=Number(r.headers.get("X-Takes-Left"))
    if(r.headers.has("X-Samples-Left")) samplesLeft=Number(r.headers.get("X-Samples-Left"))
    if(!r.ok){
      if(r.status===429){
        if(speech) speechLeft=0
        else samplesLeft=0
        message.textContent="You reached the limit for this source."
      }else if(r.status===503 || (await r.json().catch(()=>({}))).error==="speech")
        message.textContent="Speech is unavailable. Switch to the sample chime to try VoiceStudio."
      else message.textContent="VoiceStudio could not process the clip."
      return
    }
    const blob=await r.blob()
    if(active?.id!==id) return
    addClip(blob,level,speech)
    message.textContent="Saved to the VoiceStudio gallery. Play or download below."
  }catch{
    if(active?.id===id) message.textContent="Connection interrupted. No automatic retry was made."
  }finally{
    if(active?.id===id){busy=false;update()}
  }
}
export const studio={
  open(id,config){
    active={id,abort:new AbortController()}
    busy=false
    speechLeft=config.takeLimit
    samplesLeft=config.sampleLimit
    get("modes").hidden=!config.speech
    get("modes").disabled=!config.speech
    get("voice-intro").textContent=config.speech?
      "Pick a source and set its peak level. VoiceStudio normalizes each clip and saves it to your private gallery.":
      "Sample mode · Try the arcade chime at different peak levels. VoiceStudio normalizes each clip. ElevenLabs speech is off."
    line.maxLength=config.textLimit
    form.elements.mode.value=config.speech?"speech":"sample"
    update()
    get("studio").hidden=false
  },
  close(){
    active?.abort.abort()
    active=null
    for(const audio of clips.querySelectorAll("audio")) audio.pause()
    clips.replaceChildren()
    for(const url of urls.splice(0)) URL.revokeObjectURL(url)
    get("studio").hidden=true
    get("empty").hidden=false
    message.textContent=""
    form.reset()
  }
}
