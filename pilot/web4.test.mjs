import test from "node:test"
import assert from "node:assert/strict"
import {readFile} from "node:fs/promises"
import {createHash} from "node:crypto"
import {projects,trialConfig} from "./config.mjs"
import {Sessions} from "./sessions.mjs"
import {isolation} from "./images.mjs"
import {archiveCache,handle,trialBindings} from "../deploy/web4/adapter.mjs"
import {mintSession} from "../deploy/web4/upstream/server/lib.js"

const id="proof-of-humanity"
const request=(path,headers={},body)=>new Request("https://fixture.invalid"+path,{
  headers:{"user-agent":"Web4 integration test",...headers},
  ...(body?{method:"POST",body:JSON.stringify(body)}:{})
})

test("the Web4 beta serves its UI and preserves the upstream agent and session checks",async()=>{
  const env=trialBindings()
  const page=await handle(request("/"),env)
  assert.equal(page.status,200)
  assert.equal(page.headers.get("x-web4-protocol"),"web4/0.4")
  assert.equal(page.headers.get("referrer-policy"),"no-referrer")
  const body=await page.text()
  assert.match(body,/Search what people wrote/)
  assert.match(body,/sessionStorage/)
  assert.match(body,/Repo Arcade adaptation/)
  assert.match(body,/Apache 2.0/)
  assert.doesNotMatch(body,/localStorage|javascript:history.back|for 12 hours/)
  const digest=createHash("sha256").update(body.split("<script>")[1].split("</script>")[0]).digest("base64")
  assert.ok(page.headers.get("content-security-policy").includes("sha256-"+digest))
  assert.equal((await handle(request("/",{"x-web4-agent":"test"}),env)).status,403)
  assert.equal((await handle(request("/api/session",{},{}),env)).status,403)
  for(const path of ["open","summary","posts","wayback","read","search"]){
    assert.equal((await handle(request("/api/"+path),env)).status,401)
  }
  assert.equal((await handle(request("/server/lib.js"),env)).status,404)
})

test("each trial has independent storage and signing keys, and posting requires a writing record",async()=>{
  const a=trialBindings(),b=trialBindings()
  const post={title:"Field notes",body:"A local field guide",id:"test"}
  await a.POSTS.put("index",JSON.stringify([post]))
  // Test fixtures exist only in memory, with no connection to any deployed service.
  const headers={authorization:"Human "+await mintSession(a,"fixture")}
  const other={authorization:"Human "+await mintSession(b,"other")}
  const feed=await handle(request("/api/posts?q=guide",headers),a)
  assert.deepEqual((await feed.json()).results,[post])
  assert.equal((await handle(request("/api/posts",headers),b)).status,401)
  assert.deepEqual((await (await handle(request("/api/posts",other),b)).json()).results,[])
  const rejected=await handle(request("/api/posts",headers,{body:"Too short"}),a)
  assert.equal(rejected.status,422)
  assert.deepEqual(await a.POSTS.get("index","json"),[post])
})

test("search calls the real Web4 handler, caches inside the trial and preserves the archive cutoff",async t=>{
  const env=trialBindings()
  const headers={authorization:"Human "+await mintSession(env,"fixture")}
  globalThis.caches={default:archiveCache()}
  t.after(()=>delete globalThis.caches)
  const upstream=t.mock.method(globalThis,"fetch",async url=>{
    assert.equal(new URL(url).host,"web.archive.org")
    return Response.json([
      {link:"example.org",name:"An archive",first_captured:2000,last_captured:2025,capture:20},
      {link:"new.example",name:"A newer site",first_captured:2025,last_captured:2025,capture:3}
    ])
  })
  for(let i=0;i<2;i++){
    const response=await handle(request("/api/search?q=archive&src=web",headers),env)
    assert.equal(response.status,200)
    assert.match(response.headers.get("cache-control"),/no-store/)
    const {results}=await response.json()
    assert.equal(results.length,1)
    assert.equal(results[0].last,2022)
    await new Promise(done=>setImmediate(done))
  }
  assert.equal(upstream.mock.callCount(),1)
})

test("only Web4 can request the four source domains and preview files come from the pinned bundle",async()=>{
  const domains="api.stackexchange.com,en.wikipedia.org,hn.algolia.com,web.archive.org"
  assert.deepEqual(Object.keys(projects).filter(key=>projects[key].domainAllowList),[id])
  const vm={public:false,networkBlockAll:false,domainAllowList:domains,autoDeleteInterval:0,
    autoDestroyAt:new Date(Date.now()+1800000).toISOString()}
  for(const bad of [{domainAllowList:undefined},{domainAllowList:domains+",example.com"},
    {networkAllowList:"0.0.0.0/0"},{public:true},{autoDeleteInterval:30}]){
    assert.throws(()=>isolation({...vm,...bad},domains))
  }
  assert.throws(()=>isolation(vm))
  let uploaded,removed=false,revoked=false,opts
  vm.getSignedPreviewUrl=async port=>{assert.equal(port,8080);return {url:"https://demo.invalid",token:"test"}}
  vm.expireSignedPreviewUrl=async()=>{revoked=true}
  vm.delete=async()=>{removed=true}
  vm.process={executeCommand:async()=>({exitCode:0})}
  vm.fs={uploadFiles:async files=>{
    uploaded=files.map(file=>file.destination)
    for(const file of files)assert.ok((await readFile(file.source)).length)
  }}
  const sessions=new Sessions({async *list(){},async create(options){opts=options;return vm}},{budget:1})
  sessions.start("test",id)
  await sessions.active.job
  assert.equal(sessions.active.state,"ready")
  assert.equal(opts.domainAllowList,domains)
  assert.equal(opts.networkBlockAll,undefined)
  assert.equal(trialConfig.networkBlockAll,true)
  assert.equal(opts.public,false)
  assert.ok(uploaded.some(path=>path.endsWith("/functions/_middleware.js")))
  assert.equal(uploaded.filter(path=>path.includes("/functions/api/")).length,7)
  await sessions.end("test")
  assert.ok(removed&&revoked)
})
