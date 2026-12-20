import assert from "node:assert/strict"
import {randomBytes} from "node:crypto"
import test from "node:test"
import {createApp} from "./app.mjs"
import {projects} from "./config.mjs"
import {desktopAction,startArgus,uploadArgus,release} from "./argus.mjs"

const image=Buffer.from([255,216,255,217])
function fakeMachine(){
  const calls=[]
  return {sandboxClass:"windows",calls,
    process:{executeCommand:async command=>{calls.push(command);return {exitCode:0}}},
    computerUse:{
      start:async()=>calls.push("start desktop"),
      display:{
        getWindows:async()=>({windows:[{title:"Argus",width:900,height:600}]}),
        getInfo:async()=>({displays:[{isActive:true,x:0,y:0,width:1024,height:768}]})
      },
      screenshot:{takeCompressed:async()=>({screenshot:image.toString("base64")})},
      mouse:{click:async(...args)=>calls.push(["click",...args])},
      keyboard:{press:async(...args)=>calls.push(["press",...args])}
    }
  }
}
test("Argus rejects an incomplete release before uploading or launching",async t=>{
  t.mock.method(globalThis,"fetch",async url=>{
    assert.equal(url,release.url)
    return new Response("incomplete")
  })
  const machine=fakeMachine()
  await assert.rejects(uploadArgus(machine,new AbortController().signal),/Invalid Argus release/)
  assert.deepEqual(machine.calls,[])
})

test("Windows readiness requires an interactive desktop and image",async()=>{
  const machine=fakeMachine()
  const s={machine,abort:new AbortController()}
  const upload=async()=>machine.calls.push("upload")
  assert.equal(projects.argus.snapshot,"windows-medium")
  assert.equal(projects.argus.desktop,true)
  await startArgus(s,upload)
  assert.deepEqual(s.desktop,{width:1024,height:768})
  assert.match(machine.calls[1],/schtasks.*Argus.exe.*LIMITED/)
  assert.equal(machine.calls[2],"start desktop")
  machine.computerUse.screenshot.takeCompressed=async()=>({screenshot:"corrupt"})
  await assert.rejects(startArgus(s,upload),/Invalid screen frame/)
  machine.sandboxClass="linux-vm"
  await assert.rejects(startArgus(s,upload),/Windows sandbox/)
})

test("desktop input only accepts bounded pointer events and supported controls",async()=>{
  const machine=fakeMachine()
  const action=input=>desktopAction({width:640,height:480},machine.computerUse,input)
  for(const bad of [null,{}, {type:"execute"},{type:"key",key:"win"},{type:"key",key:"f",ctrl:"yes"},
    {type:"click",button:"left",x:640,y:0},{type:"move",x:-1,y:1},{type:"scroll",x:0,y:0,amount:1000},
    {type:"text",text:"x".repeat(101)},{type:"text",text:"x\n"},{type:"drag",x:1,y:2,toX:640,toY:481}])
    assert.equal(action(bad),undefined)
  await action({type:"key",key:"7",ctrl:true})()
  await action({type:"click",button:"right",x:639,y:0})()
  assert.deepEqual(machine.calls,[["press","7",["ctrl"]],["click",639,0,"right",false,undefined,[]]])
})

test("the desktop requires an active Argus invite session, matching cookie, ID and origin",async t=>{
  const origin="https://example.invalid",id=randomBytes(32).toString("hex")
  const {app,sessions}=createApp({},{origin,invite:randomBytes(32).toString("hex")})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  t.after(()=>server.close())
  const address="http://127.0.0.1:"+server.address().port+"/api/"
  const cookie="__Host-arcade-trial="+id
  const post=(action,body={},headers={})=>fetch(address+action,{method:"POST",
    headers:{"content-type":"application/json",origin,cookie,...headers},body:JSON.stringify({id,...body})})
  const machine=fakeMachine()
  const s=sessions.active={id,project:"gnm",state:"ready",machine,deadline:Date.now()+10000,desktop:{width:600,height:480}}
  assert.equal((await post("desktop/frame")).status,403)
  s.project="argus"
  for(const route of ["desktop/frame","desktop/input"]){
    assert.equal((await post(route,{}, {cookie:""})).status,403)
    assert.equal((await post(route,{id:"0".repeat(64)})).status,403)
    assert.equal((await post(route,{}, {origin:"https://other.invalid"})).status,403)
  }
  assert.equal((await post("open")).status,403)
  assert.equal((await post("desktop/input",{input:{type:"raw"}})).status,400)
  const result=await post("desktop/frame")
  assert.equal(result.headers.get("content-type"),"image/jpeg")
  assert.match(result.headers.get("cache-control"),/no-store/)
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),image)
  assert.equal((await post("desktop/frame")).status,429)
  const key={input:{type:"key",key:"2",ctrl:true}}
  assert.equal((await post("desktop/input",key)).status,204)
  s.ending=true
  assert.equal((await post("desktop/input",key)).status,403)
  assert.equal((await post("desktop/frame")).status,403)
  assert.deepEqual(machine.calls,[["press","2",["ctrl"]]])
})
