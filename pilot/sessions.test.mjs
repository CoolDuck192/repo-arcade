import assert from "node:assert/strict"
import test from "node:test"
import { Sessions } from "./sessions.mjs"
import { createApp } from "./app.mjs"
import { shouldVerify, verifyRelease } from "./verify-release.mjs"

const minute=60_000
const settle=()=>new Promise(resolve=>setImmediate(resolve))

function simulated(options={}) {
  const t = {now: Date.now(), launches:[], deleted:0, revoked:0, activity:0, ttl:[], leftovers:options.leftovers||[]}
  const build=details=>{
    const machine={
      autoDeleteInterval:0, autoDestroyAt:new Date(t.now+details.ttlMinutes*minute).toISOString(),
      networkBlockAll:true,public:false,
      process:{ executeCommand:async()=>({exitCode:0}) },
      getSignedPreviewUrl:async()=>({url:"https://example.invalid",token:"temporary"}),
      expireSignedPreviewUrl:async()=>{t.revoked++},
      refreshActivity:async()=>{t.activity++},
      setTtl:async minutes=>{t.ttl.push(minutes); machine.autoDestroyAt=new Date(t.now+minutes*minute).toISOString()},
      delete:async()=>{t.deleted++}
    }
    return machine
  }
  const client={
    async *list() { yield* t.leftovers },
    async create(details){ t.launches.push(details); return t.machine=build(details) }
  }
  const sessions=new Sessions(client,{budget:options.budget??1,clock:()=>t.now})
  return {sessions, t, client}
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

test("release check exercises the real start and proxy routes and deletes its own session",async t=>{
  const {client,t:stats}=simulated()
  const origin="https://arcade.example"
  const {app,sessions}=createApp(client,{origin})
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
  assert.equal(await verifyRelease(server,sessions,"https://elsewhere.example"),"failed at start")
  assert.equal(stats.launches.length,0)
  assert.equal(await verifyRelease(server,sessions,origin),"passed 17821 vertices 35324 triangles")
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
  assert.equal(opts.ttlMinutes,18)
  assert.equal(opts.autoStopInterval,3)
  assert.equal(sessions.info("alice").state,"ready")
  assert.equal(sessions.touch("bob").state,"ended")
  await sessions.end("bob")
  assert.equal(t.deleted,0)
  await Promise.all([sessions.end("alice"),sessions.end("alice")])
  assert.equal(t.deleted,1)
  assert.equal(t.revoked,1)
  assert.equal(sessions.start("bob").state,"limit")
  // The budget counts the last 24 hours. It is not used up for the life of the process.
  t.now+=24*60*minute-1
  assert.equal(sessions.start("bob").state,"limit")
  t.now+=1
  assert.equal(sessions.start("bob").state,"preparing")
  await sessions.end("bob")
})

test("the ten minutes start when the app is ready, however long the machine took",async()=>{
  const {sessions,t,client}=simulated()
  const create=client.create
  client.create=async details=>{const machine=await create(details); t.now+=5*minute; return machine}
  assert.deepEqual(sessions.start("slow"),{state:"preparing",waited:0})
  await sessions.active.job
  await settle()
  assert.deepEqual(sessions.info("slow"),{state:"ready",seconds:600})
  // The provider is told to destroy the machine one minute after our own deadline, never later than before.
  assert.deepEqual(t.ttl,[11])
  t.now+=10*minute-1000
  sessions.touch("slow")
  await sessions.tick()
  assert.deepEqual(sessions.info("slow"),{state:"ready",seconds:1})
  assert.equal(t.deleted,0)
  t.now+=1000
  sessions.touch("slow")
  await sessions.tick()
  assert.equal(sessions.active,null)
  assert.equal(t.deleted,1)
  assert.equal(sessions.info("slow").state,"ended")
})

test("a start that uses its whole allowance still ends by the provider\u2019s deadline",async()=>{
  const {sessions,t,client}=simulated()
  const create=client.create
  client.create=async details=>{const machine=await create(details); t.now+=7*minute+19_000; return machine}
  sessions.start("cold")
  await sessions.active.job
  await settle()
  // 18 minutes from creation is the provider's limit. Ten more would pass it, so the deadline stays put.
  assert.deepEqual(t.ttl,[])
  assert.equal(sessions.info("cold").seconds,600)
  assert.ok(sessions.active.deadline<=Date.parse(t.machine.autoDestroyAt))
})

test("a machine left behind by a restart is deleted before the next trial starts",async()=>{
  const removed=[]
  const stale=name=>({name,state:"started",delete:async()=>{removed.push(name)}})
  const {sessions,t}=simulated({leftovers:[stale("old-app"),stale("old-db"),{name:"gone",state:"destroyed"}]})
  assert.equal(await sessions.sweep(),2)
  assert.deepEqual(removed,["old-app","old-db"])
  removed.length=0
  sessions.start("next")
  await sessions.active.job
  assert.deepEqual(removed,["old-app","old-db"])
  assert.equal(t.launches.length,1)
  assert.equal(sessions.info("next").state,"ready")
  // While a trial owns a machine, nothing is swept.
  assert.equal(await sessions.sweep(),0)
  await sessions.end("next")

  const stuck=simulated({leftovers:[{name:"stuck",state:"started",delete:async()=>{throw Object.assign(Error("busy"),{statusCode:409})}}]})
  stuck.sessions.start("blocked")
  await stuck.sessions.active?.job
  await settle()
  assert.equal(stuck.t.launches.length,0)
  assert.equal(stuck.sessions.active,null)
})

test("abandoned tab and hard deadline each trigger destruction",async()=>{
  for(const visible of [false,true]){
    const {sessions,t}=simulated()
    sessions.start("tab")
    await sessions.active.job
    for(let i=0;i< (visible ? 10 : 3);i++){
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

test("anyone can start a trial from the launcher\u2019s own page, and no other site can",async(t)=>{
  const {client,t:stats}=simulated()
  const origin="https://arcade.example"
  assert.throws(()=>createApp(client,{origin:"http://arcade.example"}))
  assert.throws(()=>createApp(client,{origin,budget:0}))
  assert.throws(()=>createApp(client,{origin,budget:1001}))
  const {app,sessions}=createApp(client,{origin})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  t.after(()=>server.close())
  const url="http://127.0.0.1:"+server.address().port
  const start=(site,body={})=>fetch(url+"/api/start",{method:"POST",
    headers:{"Content-Type":"application/json",...(site?{origin:site}:{})},body:JSON.stringify({id:"f".repeat(64),...body})})
  for(const site of ["https://example.invalid",undefined]) assert.equal((await start(site)).status,403)
  assert.equal((await fetch(url+"/play")).status,403)
  assert.equal(stats.launches.length,0)
  const config=await (await fetch(url+"/trial-config")).json()
  assert.deepEqual(config,{project:"gnm",configured:true,minutes:10})
  // No code is asked for. A leftover invite field from an old page is ignored.
  const open=await start(origin,{invite:"anything"})
  assert.equal(open.status,200)
  assert.equal((await open.json()).state,"preparing")
  assert.match(open.headers.get("set-cookie"),/Max-Age=1080;/)
  await sessions.active.job
  assert.equal(stats.launches.length,1)
  await sessions.end("f".repeat(64))
  assert.equal(stats.deleted,1)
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
