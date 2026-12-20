import assert from "node:assert/strict"
import test from "node:test"
import { Sessions } from "./sessions.mjs"
import { createApp } from "./app.mjs"
import { shouldVerify, verifyRelease } from "./verify-release.mjs"

function simulated() {
  const t = {now: Date.now(), launches:[], deleted:0, revoked:0, activity:0}
  const machine={
    autoDeleteInterval:0, autoDestroyAt:new Date(30*60_000+t.now).toISOString(),
    networkBlockAll:true,public:false,
    process:{ executeCommand:async()=>({exitCode:0}) },
    getSignedPreviewUrl:async()=>({url:"https://example.invalid",token:"temporary"}),
    expireSignedPreviewUrl:async()=>{t.revoked++},
    refreshActivity:async()=>{t.activity++},
    delete:async()=>{t.deleted++}
  }
  const client={
    async *list() {},
    async create(details){ t.launches.push(details); return machine }
  }
  const sessions=new Sessions(client,{budget:1,clock:()=>t.now})
  return {sessions, t, client, machine}
}

test("release check requires an exact commit and a narrow time window",()=>{
  const sha="f".repeat(40)
  const allowed=(flag)=>shouldVerify({ARCADE_VERIFY_RELEASE:flag,RENDER_GIT_COMMIT:sha},100)
  for(const flag of [undefined,"off",sha+"@100",sha+"@999999","a".repeat(40)+"@200",sha+"@200@300"]){
    assert.equal(allowed(flag),false)
  }
  assert.equal(allowed(sha+"@200"),true)
  assert.equal(allowed(sha+"@200@argus"),true)
  assert.equal(allowed(sha+"@200@proof-of-humanity"),true)
  assert.equal(allowed(sha+"@200@serverbox"),true)
  assert.equal(allowed(sha+"@200@unreviewed"),false)
})

test("release check exercises the real invite and proxy routes and deletes its own session",async t=>{
  const {client,t:stats}=simulated()
  const origin="https://arcade.example"
  const invite="a".repeat(32)
  const {app,sessions}=createApp(client,{origin,invite})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  t.after(()=>server.close())
  const localFetch=globalThis.fetch
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    if(new URL(url).hostname==="127.0.0.1") return localFetch(url,init)
    assert.equal(new URL(url).hostname,"example.invalid")
    assert.equal(init.headers.cookie,undefined)
    assert.equal(init.body,undefined)
    if(new URL(url).pathname==="/") return new Response("GNM Head")
    const data=Buffer.alloc(637748)
    data.writeUInt32LE(17821,0)
    data.writeUInt32LE(35324,4)
    return new Response(data)
  })
  assert.equal(await verifyRelease(server,sessions,origin,""),"failed at invite")
  assert.equal(stats.launches.length,0)
  assert.equal(await verifyRelease(server,sessions,origin,invite),"passed 17821 vertices 35324 triangles")
  assert.equal(stats.deleted,1)
  assert.equal(sessions.active,null)
})

test("double click, concurrent guests, capability isolation and launch budget",async()=>{
  const {sessions,t} = simulated()
  assert.equal(sessions.start("alice").state,"preparing")
  sessions.start("alice")
  assert.equal(sessions.start("bob").state,"busy")
  await sessions.active.job
  assert.equal(t.launches.length,1)
  const opts=t.launches[0]
  assert.equal(opts.public,false)
  assert.equal(opts.ephemeral,true)
  assert.equal(opts.networkBlockAll,true)
  assert.equal(opts.ttlMinutes,30)
  assert.equal(opts.autoStopInterval,3)
  assert.equal(sessions.info("alice").state,"ready")
  assert.equal(sessions.touch("bob").state,"ended")
  await sessions.end("bob")
  assert.equal(t.deleted,0)
  await Promise.all([sessions.end("alice"),sessions.end("alice")])
  assert.equal(t.deleted,1)
  assert.equal(t.revoked,1)
  assert.equal(sessions.start("bob").state,"limit")
})

test("abandoned tab and hard deadline each trigger destruction",async()=>{
  for(const visible of [false,true]){
    const {sessions,t}=simulated()
    sessions.start("tab")
    await sessions.active.job
    for(let i=0;i< (visible ? 30 : 3);i++){
      assert.ok(sessions.active)
      t.now+=60000
      if(visible) sessions.touch("tab")
      await sessions.tick()
    }
    assert.equal(sessions.active,null)
    assert.equal(t.deleted,1)
  }
})

test("closing during provisioning still deletes the eventual sandbox",async()=>{
  const {sessions,t,client}=simulated()
  const original=client.create
  const delayed=Promise.withResolvers()
  client.create=async opts=>{await delayed.promise; return original(opts)}
  sessions.start("tab")
  await new Promise(resolve=>setImmediate(resolve))
  const closed=sessions.end("tab")
  delayed.resolve()
  await closed
  assert.equal(t.deleted,1)
  assert.equal(t.revoked,0)
  assert.equal(sessions.active,null)
})

test("wrong origins and bad invites cannot allocate or read a trial",async(t)=>{
  const {client,t:stats}=simulated()
  const origin="https://arcade.example"
  assert.throws(()=>createApp(client,{origin}))
  const {app}=createApp(client,{origin,invite:"a".repeat(32)})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  t.after(()=>server.close())
  const url="http://127.0.0.1:"+server.address().port
  for(const site of ["https://example.invalid",origin]) {
    const res=await fetch(url+"/api/start",{method:"POST",headers:{"Content-Type":"application/json",origin:site},
      body:JSON.stringify({id:"f".repeat(64),invite:site===origin?"bad":"a".repeat(32)})})
    assert.equal(res.status,403)
  }
  assert.equal((await fetch(url+"/play")).status,403)
  assert.equal(stats.launches.length,0)
})

test("a Render service awaiting credentials has no launch path",async t=>{
  const origin="https://arcade.example"
  const {app}=createApp(null,{origin})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  t.after(()=>server.close())
  const url="http://127.0.0.1:"+server.address().port
  const state=await fetch(url+"/trial-config")
  assert.equal((await state.json()).configured,false)
  assert.equal(state.headers.get("access-control-allow-origin"),"*")
  const start=await fetch(url+"/api/start",{method:"POST",headers:{"Content-Type":"application/json",origin},
    body:JSON.stringify({id:"f".repeat(64)})})
  assert.equal(start.status,503)
  assert.equal((await fetch(url+"/play")).status,403)
})
