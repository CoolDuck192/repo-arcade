import test from "node:test"
import assert from "node:assert/strict"
import {Sessions} from "./sessions.mjs"
import {createApp} from "./app.mjs"
import {projects,trialConfig} from "./config.mjs"
import {definition,imageRequest,companions,resolvePeers,probeImage} from "./images.mjs"
import releases from "../deploy/catalog/releases.json" with {type:"json"}
import {profiles} from "../deploy/catalog/plan.mjs"
import commands from "../deploy/catalog/entrypoints.json" with {type:"json"}

test("every public trial maps to a pinned image or local build and a known command",()=>{
  assert.equal(Object.keys(releases).length,134)
  assert.equal(Object.hasOwn(trialConfig,"snapshot"),false)
  for(const p of profiles){
    const enabled=["ready","isolated"].includes(releases[p.id])
    assert.equal(Object.hasOwn(projects,p.id),enabled,p.id)
    if(!enabled)continue
    const def=definition(p.id)
    const {image,resources,snapshot}=imageRequest(def)
    if(snapshot){assert.equal(snapshot,def.namedImage);continue}
    assert.ok(image&&def.port>0&&def.port<65536&&resources.memory>=2&&resources.cpu>=1,p.id)
    if(typeof image==="string")assert.match(image,/@sha256:[0-9a-f]{64}$/)
    assert.ok(commands[p.id]?.length,p.id)
    for(const child of companions(p))assert.ok(commands["side-"+child.type]?.length,p.id)
  }
  assert.throws(()=>definition("../../app"))
  const sessions=new Sessions(null,{budget:1})
  assert.equal(sessions.start("tab","__proto__").state,"failed")
  assert.equal(sessions.remaining,1)
})

test("peer substitutions preserve protocols, names and secret material",()=>{
  const names={redis:"172.24.0.3",db:"172.24.0.4"}
  assert.equal(resolvePeers("redis://redis:6379",names),"redis://172.24.0.3:6379")
  assert.equal(resolvePeers("postgresql://arcade:x@db:5432/arcade",names),"postgresql://arcade:x@172.24.0.4:5432/arcade")
  assert.equal(resolvePeers("db",names),names.db)
  assert.equal(resolvePeers("mydb",names),"mydb")
  assert.equal(resolvePeers("https://example.org/database",names),"https://example.org/database")
})

test("a linked trial authorizes only its own private database, renews and removes both machines",async t=>{
  let now=Date.now()
  const events=[]
  const vm=id=>({
    id,networkBlockAll:true,public:false,autoDeleteInterval:0,
    autoDestroyAt:new Date(now+1800000).toISOString(),
    getSignedPreviewUrl:async()=>({url:"https://preview.invalid",token:"private"}),
    async expireSignedPreviewUrl(){events.push("expire")},
    async updateNetworkSettings({networkAllowList}){
      assert.equal(networkAllowList,"172.24.0.3/32")
      this.networkBlockAll=false
      this.networkAllowList=networkAllowList
    },
    async refreshData(){},
    async refreshActivity(){events.push("refresh "+id)},
    async delete(){events.push("delete "+id)},
    process:{async executeCommand(line,_,env){
      if(line.startsWith("hostname"))return {exitCode:0,result:id==="db"?"172.24.0.3":events.includes("db")?"10.0.0.2 172.24.0.2":"10.0.0.2"}
      if(env?.CMD_DB_URL)assert.match(env.CMD_DB_URL,/@172\.24\.0\.3:5432/)
      return {exitCode:0}
    }}
  })
  const client={async *list(){},async create(opts){
    assert.equal(opts.networkBlockAll,true)
    assert.equal(opts.public,false)
    assert.equal(opts.ephemeral,true)
    assert.ok(Boolean(opts.snapshot)!==Boolean(opts.image))
    const id=opts.snapshot?"db":"main"
    if(id==="db")assert.equal(opts.linkedSandbox,"main")
    events.push(id)
    return vm(id)
  }}
  t.mock.method(globalThis,"fetch",async()=>new Response("HedgeDoc"))
  const sessions=new Sessions(client,{budget:1,clock:()=>now})
  sessions.start("alice","hedgedoc")
  await sessions.active.job
  assert.equal(sessions.info("alice").state,"ready")
  now+=61000
  sessions.touch("alice")
  await sessions.end("alice")
  assert.deepEqual(events,["main","db","refresh main","refresh db","expire","delete db","delete main"])
  assert.equal(sessions.active,null)
})

test("reject an application redirect outside its own preview",async t=>{
  t.mock.method(globalThis,"fetch",async()=>Response.redirect("http://localhost:80"))
  const s={preview:{url:"https://preview.invalid"},abort:new AbortController(),project:"hedgedoc"}
  assert.equal(await probeImage(s,definition(s.project),2),false)
})

test("only the invited session can read its own app credentials",async t=>{
  const origin="https://trial.example"
  const {app,sessions}=createApp({},{origin,invite:"a".repeat(32)})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  t.after(()=>server.close())
  const home="http://127.0.0.1:"+server.address().port
  const id="a".repeat(64)
  const login={user:"visitor",password:"test-only"}
  sessions.active={id,login,project:"linkding",state:"ready",deadline:Date.now()+10000,preview:{url:"https://demo.invalid"}}
  const open=cookie=>fetch(home+"/api/open",{method:"POST",body:JSON.stringify({id}),headers:{origin,"Content-Type":"application/json",cookie}})
  assert.equal((await open("")).status,403)
  assert.equal((await open("__Host-arcade-trial="+"b".repeat(64))).status,403)
  const resp=await open("__Host-arcade-trial="+id)
  assert.deepEqual((await resp.json()).login,login)
  assert.match(resp.headers.get("cache-control"),/no-store/)
  const config=await (await fetch(home+"/trial-config?project=linkding")).json()
  assert.equal(config.meta.name,"Linkding")
  assert.equal(config.login,undefined)
  const blocked=Object.keys(releases).find(id=>!Object.hasOwn(projects,id))
  if(blocked)assert.equal((await fetch(home+"/trial-config?project="+blocked)).status,404)
})
