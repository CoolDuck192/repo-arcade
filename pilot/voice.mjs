// The only call that leaves the launcher for ElevenLabs is an explicit speech request.
// Samples go directly to the same VoiceStudio mastering and gallery pipeline.
const sampleRate = 24_000
const maxBytes = 5 * 1024 * 1024
const speechEndpoint = "https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb?output_format=pcm_24000"
export const textLimit = 240
export const takeLimit = 3
export const sampleLimit = 6

function wav(pcm){
  if(pcm.length<2 || pcm.length%2!==0) throw Error("Invalid PCM")
  const header = Buffer.alloc(44)
  header.write("RIFF")
  header.writeUInt32LE(pcm.length+36,4)
  header.write("WAVEfmt ",8)
  header.writeUInt32LE(16,16)
  header.writeUInt16LE(1,20)
  header.writeUInt16LE(1,22)
  header.writeUInt32LE(sampleRate,24)
  header.writeUInt32LE(sampleRate*2,28)
  header.writeUInt16LE(2,32)
  header.writeUInt16LE(16,34)
  header.write("data",36)
  header.writeUInt32LE(pcm.length,40)
  return Buffer.concat([header,pcm])
}

function arcadeChime(){
  const notes = [329.63,493.88,659.25,830.61,987.77,1318.51]
  const size = Math.floor(sampleRate*0.205)
  const pcm = Buffer.alloc(size*notes.length*2)
  for(let i=0;i<pcm.length/2;i++){
    const t = (i%size)/size
    const phase = 2*Math.PI*notes[Math.floor(i/size)]*i/sampleRate
    const envelope = Math.min(t*28,1)*(1-t)**1.8
    pcm.writeInt16LE(Math.round(7400*envelope*(Math.sin(phase)+0.2*Math.sin(3*phase))),i*2)
  }
  return wav(pcm)
}

async function readAudio(response) {
  if(!response.ok || !response.body || Number(response.headers.get("content-length"))>maxBytes){
    await response.body?.cancel()
    throw Error("Audio unavailable")
  }
  let length=0
  const parts=[]
  for await(const part of response.body){
    length+=part.length
    if(length>maxBytes) throw Error("Audio too long")
    parts.push(part)
  }
  return Buffer.concat(parts)
}

async function speech(key,text,signal) {
  const result=await fetch(speechEndpoint,{
    method:"POST",redirect:"error",signal,
    headers:{"xi-api-key":key,"Content-Type":"application/json"},
    body:JSON.stringify({model_id:"eleven_flash_v2_5",text})
  })
  if(!result.ok || !/^(audio\/|application\/octet-stream)/i.test(result.headers.get("content-type")||"")){
    await result.body?.cancel()
    console.warn("Speech provider declined request",result.status)
    throw Error("Speech unavailable")
  }
  return wav(await readAudio(result))
}

async function master(s,input,level,name,signal) {
  const studio=async (path,body)=>fetch(new URL(path,s.preview.url),{
    method:body?"POST":"GET",redirect:"error",signal,body,
    headers:{Authorization:"Bearer "+s.studioToken,"X-Daytona-Skip-Preview-Warning":"true"}
  })
  const form=new FormData()
  form.set("audio",new Blob([input],{type:"audio/wav"}),"source.wav")
  form.set("target_dbfs",String(level))
  const output=await readAudio(await studio("/tools/normalize-speech",form))
  if(output.toString("ascii",0,4)!=="RIFF"||output.toString("ascii",8,12)!=="WAVE") throw Error("Invalid WAV")
  const upload=new FormData()
  upload.set("audio",new Blob([output],{type:"audio/wav"}),"take.wav")
  upload.set("name",name)
  const saved=await studio("/gallery/upload",upload)
  if(!saved.ok) throw Error("Gallery unavailable")
  const {id}=await saved.json()
  if(typeof id!=="string" || !/^[0-9a-f]{8}$/.test(id)) throw Error("Invalid gallery clip")
  const preview=await readAudio(await studio("/gallery/voices/"+id+"/preview"))
  if(!preview.equals(output)) throw Error("Incomplete preview")
  return preview
}

export async function renderTake(s,body,key,res){
  const {mode,level}=body
  const sample=mode==="sample"
  const text=typeof body.text==="string"?body.text.trim():""
  if(![-2,-6,-12].includes(level)||(!sample && (mode!=="speech" || !text || text.length>textLimit)))
    return res.sendStatus(400)
  if(!sample&&!key) return res.sendStatus(503)
  if(s.recording) return res.sendStatus(409)
  s.samples ??= 0
  if(sample?s.samples>=sampleLimit:s.takes>=takeLimit) return res.sendStatus(429)
  // Reserve before awaiting any provider call. Even a failed response may consume credits.
  const name=sample?"Arcade chime "+(++s.samples):"George "+(++s.takes)
  res.set("X-Takes-Left",String(takeLimit-s.takes))
  res.set("X-Samples-Left",String(sampleLimit-s.samples))
  s.recording=true
  let phase=sample?"studio":"speech"
  try {
    const signal=AbortSignal.any([s.abort.signal,AbortSignal.timeout(55000)])
    const input=sample?arcadeChime():await speech(key,text,signal)
    phase="studio"
    const output=await master(s,input,level,name,signal)
    res.set("Content-Type","audio/wav").send(output)
  } catch {
    res.status(502).json({error:phase})
  } finally {
    s.recording=false
  }
}
