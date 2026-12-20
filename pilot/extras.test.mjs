import test from "node:test"
import assert from "node:assert/strict"
import {existsSync,readFileSync} from "node:fs"
import {extras,releases} from "./extras.mjs"
import {projects,trialConfig} from "./config.mjs"
import {Sessions} from "./sessions.mjs"
import {allowed} from "../deploy/extra/monitor.mjs"
import {logFrame} from "../deploy/extra/logs.mjs"
import {createKin} from "../deploy/kin/kin.mjs"
import catalog from "../src/data/projects.json" with {type:"json"}

test("each additional trial has one catalog source, a launcher and blocked outbound traffic",()=>{
  const script=readFileSync(new URL("ui/trial.js",import.meta.url),"utf8")
  assert.equal(trialConfig.networkBlockAll,true)
  for(const [id,def] of Object.entries(extras)){
    assert.equal(projects[id],def)
    assert.equal(def.native,true)
    assert.equal(def.domainAllowList,undefined)
    const matches=catalog.filter(p=>p.id===id)
    assert.equal(matches.length,1)
    assert.equal(matches[0].pilot,"https://repo-arcade-play.onrender.com/try/"+id)
    assert.ok(script.includes(matches[0].repository))
    if(releases[id]){
      assert.ok(releases[id].url.startsWith("https://github.com/"+matches[0].repository+"/releases/download/"))
      assert.match(releases[id].sha256,/^[a-f0-9]{64}$/)
    }
  }
})

test("signed previews are revoked and trial bundles stay in the guest",async()=>{
  for(const id of ["kin","live2d-forge","dozzle"]){
    const calls=[]
    const machine={networkBlockAll:true,public:false,autoDeleteInterval:0,autoDestroyAt:new Date(Date.now()+120000),
      getSignedPreviewUrl:async()=>({url:"https://example.invalid",token:"temporary"}),
      expireSignedPreviewUrl:async(port,token)=>calls.push([port,token]),
      delete:async()=>calls.push("deleted"),
      fs:{uploadFiles:async files=>{
        for(const f of files){
          assert.ok(existsSync(f.source))
          assert.match(f.destination,/^\/tmp\/[\w.-]+$/)
        }
        calls.push("uploaded")
      }},
      process:{executeCommand:async()=>({exitCode:0})}
    }
    const client={async *list(){},async create(opts){
      assert.equal(opts.networkBlockAll,true)
      assert.equal(opts.public,false)
      assert.equal(opts.ephemeral,true)
      if(id==="dozzle")assert.ok(opts.image)
      else assert.equal(opts.snapshot,"daytona-small")
      return machine
    }}
    const sessions=new Sessions(client,{budget:1})
    sessions.start("trial",id)
    await sessions.active.job
    assert.equal(sessions.info("trial").state,"ready")
    await sessions.end("trial")
    assert.deepEqual(calls,["uploaded",[extras[id].port,"temporary"],"deleted"])
  }
})

test("the ServerBox monitor permits login and read-only status requests",()=>{
  assert.equal(allowed("POST","/api/v1/login"),true)
  for(const path of ["/","/assets/index-Q2.js","/api/v1/health","/api/v1/metrics","/api/v1/status","/api/v1/process"]){
    assert.equal(allowed("GET",path),true)
    assert.equal(allowed("POST",path),false)
  }
  for(const path of ["/api/v1/exec","/api/v1/terminal/ws","/api/v1/fs/read","/api/v1/power","/api/v1/ws-ticket","/assets/../api/v1/exec"]){
    for(const method of ["GET","POST","PUT","DELETE"])assert.equal(allowed(method,path),false)
  }
})

test("Dozzle log frames preserve stream type, time, UTF-8 byte count and newline",()=>{
  const frame=logFrame({stream:2,time:0,text:"slow → retry"})
  assert.equal(frame[0],2)
  assert.equal(frame.readUInt32BE(4),frame.length-8)
  assert.equal(frame.subarray(8).toString(),"1970-01-01T00:00:00.000Z slow → retry\n")
})

test("Kin runs its sample queries, graph, RSVP and reminder mutations offline",async()=>{
  const dispatch=await createKin()
  const {people,graph,layout,cities,feed}=await dispatch("overview")
  const id=people[0].people[0]._id
  assert.equal((await dispatch("person",{id}))._id,id)
  assert.equal(graph.nodes.length,31)
  assert.equal(layout.ex.length,graph.nodes.length)
  assert.ok(cities.cities.length>1)
  assert.ok(feed.comingUp.some(u=>u.type==="gift"))
  const event=feed.comingUp.find(u=>u.type==="event")
  await dispatch("rsvp",{id:event.update._id,going:true})
  assert.ok((await dispatch("overview")).feed.comingUp.some(u=>u.going))
  const fireAt=Date.now()+3600000
  const key=await dispatch("remind",{id,title:"Catch up",fireAt})
  await dispatch("snooze",{id:key})
  assert.equal((await dispatch("overview")).reminders.upcoming[0].fireAt,fireAt+86400000)
  await dispatch("complete",{id:key})
  assert.equal((await dispatch("overview")).reminders.upcoming.length,0)
  await assert.rejects(dispatch("remind",{id:"unknown",title:"test",fireAt}))
  await assert.rejects(dispatch("purchase",{}))
  await assert.rejects(dispatch("person",{id:"unknown"}))
})
