import assert from "node:assert/strict"
import test from "node:test"
import { createApp } from "./app.mjs"
import { projects } from "./config.mjs"
import { takeLimit,textLimit } from "./voice.mjs"

async function setup(t,elevenKey=""){
  let disposed=false
  const commands=[],launches=[]
  const client={
    async *list(){},
    async create(options){
      launches.push(options)
      return {
        autoDeleteInterval:0,autoDestroyAt:new Date(Date.now()+1800000).toISOString(),networkBlockAll:true,public:false,
        process:{executeCommand:async (...args)=>{commands.push(args);return {exitCode:0}}},
        getSignedPreviewUrl:async port=>{assert.equal(port,3900);return {url:"https://studio.invalid/",token:"temporary"}},
        expireSignedPreviewUrl:async()=>{},delete:async()=>{disposed=true}
      }
    }
  }
  const origin="https://arcade.example",invite="i".repeat(32),id="1".repeat(64)
  const {app,sessions}=createApp(client,{origin,invite,elevenKey,enabled:["voicestudio"]})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(r=>server.once("listening",r))
  t.after(async ()=>{await sessions.end(id);server.close();assert.ok(disposed)})
  const base="http://127.0.0.1:"+server.address().port
  const request=globalThis.fetch
  let cookie=""
  const post=(path,body={},options={})=>request(base+"/api/"+path,{
    method:"POST",headers:{origin,cookie,"Content-Type":"application/json",...options},
    body:JSON.stringify({id,...body})
  })
  const voice=(body={},headers)=>post("voice",{level:-6,mode:"speech",text:"Hello!",...body},headers)
  const details=await (await request(base+"/trial-config?project=voicestudio")).json()
  assert.equal(details.speech,!!elevenKey)
  assert.ok(!elevenKey||!JSON.stringify(details).includes(elevenKey))
  assert.equal((await (await request(base+"/trial-config")).json()).configured,false)
  for(const project of ["gnm","constructor","custom",["voicestudio"]])
    assert.equal((await post("start",{invite,project})).status,503)
  assert.equal(launches.length,0)
  const launch=await post("start",{project:"voicestudio",invite})
  cookie=launch.headers.get("set-cookie").split(";")[0]
  await sessions.active.job
  assert.equal(launches.length,1)
  assert.equal(launches[0].snapshot,projects.voicestudio.snapshot)
  assert.equal(launches[0].networkBlockAll,true)
  assert.equal(launches[0].labels.project,"voicestudio")
  assert.ok(!elevenKey||!JSON.stringify([commands,launches]).includes(elevenKey))
  assert.equal((await request(base+"/play",{headers:{cookie}})).status,403)
  return {voice,post,token:commands[0][2].OMNIVOICE_API_KEY}
}

function providers(t,key,token){
  const calls=[]
  let audio
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    const addr=new URL(url)
    calls.push(addr.hostname)
    assert.equal(opts.redirect,"error")
    if(addr.hostname==="api.elevenlabs.io"){
      assert.equal(opts.headers["xi-api-key"],key)
      assert.deepEqual(JSON.parse(opts.body),{model_id:"eleven_flash_v2_5",text:"Hello!"})
      assert.equal(addr.searchParams.get("output_format"),"pcm_24000")
      return new Response(Buffer.alloc(4800),{headers:{"content-type":"audio/pcm"}})
    }
    assert.equal(addr.hostname,"studio.invalid")
    assert.equal(opts.headers.Authorization,"Bearer "+token)
    assert.equal(opts.headers["xi-api-key"],undefined)
    if(addr.pathname==="/tools/normalize-speech"){
      assert.equal(opts.body.get("target_dbfs"),"-6")
      audio=Buffer.from(await opts.body.get("audio").arrayBuffer())
      assert.equal(audio.toString("ascii",0,4),"RIFF")
      assert.equal(audio.readUInt32LE(24),24000)
      return new Response(audio)
    }
    if(addr.pathname==="/gallery/upload") return Response.json({id:"1a2c0000"})
    assert.equal(addr.pathname,"/gallery/voices/1a2c0000/preview")
    return new Response(audio)
  })
  return calls
}

test("missing key permits the sample, never sends it to ElevenLabs",async t=>{
  const {voice,token,post}=await setup(t)
  const calls=providers(t,"",token)
  assert.equal((await voice()).status,503)
  const result=await voice({mode:"sample"})
  assert.equal(result.headers.get("content-type"),"audio/wav")
  assert.equal(result.headers.get("x-takes-left"),String(takeLimit))
  assert.deepEqual(calls,Array(3).fill("studio.invalid"))
  await post("end")
  assert.equal((await voice({mode:"sample"})).status,403)
})

test("speech requires an active cookie and id, validates text, bounds calls and isolates secrets",async t=>{
  const key="local-test-credential"
  const {voice,token}=await setup(t,key)
  const calls=providers(t,key,token)
  for(const body of [{mode:"bad"},{level:-30},{text:" "},{text:"x".repeat(textLimit+1)}])
    assert.equal((await voice(body)).status,400)
  assert.equal((await voice({id:"b".repeat(64)})).status,403)
  assert.equal((await voice({},{cookie:""})).status,403)
  assert.equal((await voice({},{origin:"https://other.invalid"})).status,403)
  assert.equal(calls.length,0)
  for(let i=0;i<takeLimit;i++){
    const result=await voice()
    assert.equal(result.status,200)
    assert.equal(result.headers.get("x-takes-left"),String(takeLimit-1-i))
    assert.equal((await result.arrayBuffer()).byteLength,4844)
  }
  assert.equal((await voice()).status,429)
  assert.equal(calls.filter(x=>x==="api.elevenlabs.io").length,takeLimit)
})

test("parallel speech and provider errors cannot bypass caps, leak errors or trigger retries",async t=>{
  const {voice}=await setup(t,"local-test-credential")
  const started=Promise.withResolvers(),finish=Promise.withResolvers()
  const mock=t.mock.method(globalThis,"fetch",async ()=>{
    started.resolve()
    await finish.promise
    return new Response("sensitive provider details",{status:401})
  })
  const one=voice()
  await started.promise
  assert.equal((await voice()).status,409)
  finish.resolve()
  const result=await one
  assert.equal(result.status,502)
  assert.deepEqual(await result.json(),{error:"speech"})
  assert.equal(result.headers.get("x-takes-left"),String(takeLimit-1))
  assert.equal(mock.mock.callCount(),1)
})
