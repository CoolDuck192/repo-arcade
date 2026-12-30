import { test } from "node:test"
import assert from "node:assert/strict"
import { matchProjects, validateCatalog, parseCommand } from "../src/lib/catalog.ts"
import {readFileSync} from "node:fs"

const data = JSON.parse(readFileSync("src/data/projects.json", "utf8"))
test("Only reviewed, pinned builds, including prelaunch entries",()=>{
  const catalog=validateCatalog(data)
  for(const id of ["gnm","voicestudio","immich","twenty","argus","proof-of-humanity","libredesk","serverbox","dozzle","kin","live2d-forge"]){
    assert.ok(catalog.some(p=>p.id===id), "Missing build " + id)
  }
  assert.throws(()=>validateCatalog([data[0],data[0]]))
  assert.throws(()=>validateCatalog([{...data[0],revision:"main"}]))
  for(const launch of ["javascript:alert(1)","http://example.com","https://me:pass@example.com","https://example.com/?token=123"]){
    assert.throws(()=>validateCatalog([{...data[0],launch}]))
    assert.throws(()=>validateCatalog([{...data[0],pilot:launch}]))
  }
})
test("Search combines terms, repository and language",()=>{
  assert.deepEqual(matchProjects(data," google PYTHON ").map(p=>p.id),["gnm"])
  const matches=matchProjects(data,"typescript").map(p=>p.id)
  assert.ok(matches.includes("immich") && matches.includes("twenty"))
  assert.equal(matchProjects(data,"unknown").length,0)
})
test("Commands handle mixed case, pasted terms and whitespace",()=>{
  assert.deepEqual(parseCommand(" /run   GNM  "),{action:"run",value:"gnm"})
  assert.deepEqual(parseCommand("search Photos"),{action:"search",value:"photos"})
  assert.equal(parseCommand("ls").action,"explore")
  assert.equal(parseCommand("cat /tmp").action,"search")
})

// The whole catalog: hand-made entries, app profiles and source-only listings.
const read=path=>JSON.parse(readFileSync(path,"utf8"))
const apps=read("deploy/catalog/apps.json")
const listings=read("src/data/listings.json")
const categories=read("src/data/categories.json")
const stars=read("src/data/stars.json")
const catalog=[...data,...apps,...listings.map(p=>({...p,listing:true}))]
const sourceKey=p=>((p.host??"github.com")+"/"+p.repository).toLowerCase()
const onGitHub=p=>!p.host||p.host==="github.com"

test("Every project sits in a known category",()=>{
  const known=new Set(categories.map(c=>c.name))
  for(const p of catalog)assert.ok(known.has(p.category),p.id+" uses the unknown category "+p.category)
  // The same rules the build applies, with only the fields the site reads from an app profile.
  const site=({id,name,summary,category,language,host,repository,revision,version,origin,listing})=>
    ({id,name,summary,category,language,host,repository,revision,version,origin,listing})
  assert.equal(validateCatalog([...data,...apps.map(site),...listings.map(p=>({...p,listing:true}))],categories).length,catalog.length)
  assert.throws(()=>validateCatalog([{...data[0],category:"Nowhere"}],categories),/unknown category/)
})
test("Every category has a group, a one-line summary and at least one project",()=>{
  assert.equal(new Set(categories.map(c=>c.name)).size,categories.length,"Duplicate category name")
  const groups=new Set(categories.map(c=>c.group))
  assert.ok(groups.size>=4&&groups.size<=7,"Expected 4 to 7 groups, found "+groups.size)
  for(const c of categories){
    assert.ok(c.name?.trim()&&c.group?.trim(),"A category needs a name and a group")
    assert.ok(typeof c.summary==="string"&&c.summary.trim()&&c.summary.length<80&&!c.summary.includes("\n"),
      c.name+" needs a one-line summary under 80 characters")
    assert.ok(catalog.some(p=>p.category===c.name),"No project uses the category "+c.name)
  }
  // Categories of one group stay together, because the file order is the display order.
  const order=categories.map(c=>c.group).filter((g,i,all)=>g!==all[i-1])
  assert.equal(order.length,groups.size,"Keep the categories of a group next to each other")
})
test("No repository and no ID appears twice",()=>{
  const seen=new Map()
  const ids=new Set()
  for(const p of catalog){
    assert.ok(!ids.has(p.id),"Duplicate ID "+p.id)
    ids.add(p.id)
    const key=sourceKey(p)
    assert.ok(!seen.has(key),p.id+" repeats the repository of "+seen.get(key))
    seen.set(key,p.id)
  }
})
test("Every listing has a pinned revision, a version, an origin and a short summary",()=>{
  const origins=["GitHub trending","Awesome Edge Computing","Editor's pick"]
  assert.ok(listings.length>0)
  for(const p of listings){
    assert.match(p.revision,/^[a-f0-9]{40}$/,p.id+" needs a 40-character revision")
    assert.ok(origins.includes(p.origin),p.id+" needs a known origin")
    assert.ok(typeof p.version==="string"&&p.version.trim(),p.id+" needs a version")
    assert.ok(onGitHub(p)&&/^[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(p.repository),p.id+" needs a GitHub repository")
    assert.ok(!p.launch&&!p.pilot&&!p.pending,p.id+" is a listing and has no trial")
    assert.ok(/^[A-Z].*\.$/.test(p.summary)&&p.summary.length<=90,p.id+" needs a one-sentence summary of at most 90 characters")
  }
  const listing={...listings[0],listing:true}
  assert.throws(()=>validateCatalog([{...listing,origin:undefined}]),/origins/)
  assert.throws(()=>validateCatalog([{...listing,origin:"Somewhere else"}]),/origins/)
  assert.throws(()=>validateCatalog([{...listing,pilot:"https://example.com/try"}]),/no trial/)
  assert.throws(()=>validateCatalog([{...data[0],origin:"Somewhere else"}]),/origins/)
})
test("Star counts cover every GitHub project and nothing else",()=>{
  const expected=new Set(catalog.filter(onGitHub).map(p=>p.repository))
  for(const repository of expected){
    assert.ok(Number.isInteger(stars[repository])&&stars[repository]>=0,
      "No star count for "+repository+". Run npm run refresh:listings -- --only <id>")
  }
  for(const repository of Object.keys(stars))assert.ok(expected.has(repository),"Star count without a project: "+repository)
})

const {apply,formatListings,formatStars,lookup,versionLabel}=await import("../scripts/refresh-listings.mjs")
const sha=letter=>letter.repeat(40)
test("A refresh updates what it can reach and keeps what it cannot",async()=>{
  const sample=[
    {id:"one",name:"One",summary:"Do one thing.",category:"Games",language:"C",repository:"a/one",revision:sha("a"),version:"v1",origin:"Editor's pick"},
    {id:"two",name:"Two",summary:"Do another.",category:"Games",language:"C",repository:"a/two",revision:sha("b"),version:"main · bbbbbbb",origin:"Editor's pick"},
    {id:"gone",name:"Gone",summary:"Do nothing.",category:"Games",language:"C",repository:"a/gone",revision:sha("c"),version:"v3",origin:"Editor's pick"},
  ]
  const pinned=[{id:"app",repository:"b/app",revision:sha("d"),version:"1.0"},{id:"elsewhere",host:"codeberg.org",repository:"b/elsewhere"}]
  const asked=[]
  const answer=async query=>{
    asked.push(query)
    return {data:{
      r0:{nameWithOwner:"a/one",stargazerCount:12,defaultBranchRef:{name:"main",target:{oid:sha("e")}},latestRelease:{tagName:"v2"}},
      r1:{nameWithOwner:"z/two",stargazerCount:5,defaultBranchRef:{name:"trunk",target:{oid:sha("f")}},latestRelease:null},
      r2:null,
      r3:{nameWithOwner:"b/app",stargazerCount:7,defaultBranchRef:{name:"main",target:{oid:sha("9")}},latestRelease:{tagName:"9.9"}},
    },errors:[{type:"NOT_FOUND",path:["r2"]}]}
  }
  const found=await lookup(["a/one","a/two","a/gone","b/app"],answer)
  assert.equal(asked.length,1)
  assert.ok(asked[0].includes('repository(owner: "a", name: "gone")'))
  assert.deepEqual(found.get("a/gone"),{error:"NOT_FOUND"})
  const result=apply(sample,pinned,{"a/one":10,"a/gone":3,"old/removed":99},found,null)
  assert.deepEqual(result.listings.map(p=>[p.id,p.revision,p.version]),[
    ["one",sha("e"),"v2"],["two",sha("f"),"trunk · fffffff"],["gone",sha("c"),"v3"]])
  assert.deepEqual(result.stars,{"a/one":12,"a/two":5,"a/gone":3,"b/app":7})
  assert.equal(result.skipped.length,1)
  assert.match(result.skipped[0],/^gone \(a\/gone\): NOT_FOUND/)
  assert.ok(result.changes.some(line=>/^one: revision aaaaaaa -> eeeeeee, version v1 -> v2, stars 10 -> 12$/.test(line)))
  assert.ok(result.changes.some(line=>line.startsWith("two:")&&line.includes("moved: now at z/two")))
  assert.ok(result.changes.includes("app: stars none -> 7"))
  // A pinned build keeps its revision and version, and --only leaves the rest alone.
  assert.equal(pinned[0].revision,sha("d"))
  const partial=apply(sample,pinned,{"a/one":10},found,new Set(["two"]))
  assert.deepEqual(partial.listings.map(p=>p.revision),[sha("a"),sha("f"),sha("c")])
  assert.deepEqual(partial.stars,{"a/one":10,"a/two":5})
  // A failed request skips the whole batch without losing an entry.
  const offline=await lookup(["a/one"],async()=>{throw new Error("offline")})
  assert.deepEqual(apply(sample,[],{},offline,null).listings,sample)
})
test("A refresh can sign in with GITHUB_TOKEN",async()=>{
  const {createServer}=await import("node:http")
  const seen=[]
  const server=createServer((request,response)=>{
    let body=""
    request.on("data",chunk=>body+=chunk)
    request.on("end",()=>{
      seen.push({method:request.method,sign:request.headers.authorization,query:JSON.parse(body).query})
      if(request.headers.authorization!=="bearer test-token"){response.writeHead(401);return response.end("{}")}
      response.setHeader("content-type","application/json")
      response.end(JSON.stringify({data:{r0:{nameWithOwner:"a/one",stargazerCount:3,defaultBranchRef:{name:"main",target:{oid:sha("1")}},latestRelease:null}}}))
    })
  })
  await new Promise(done=>server.listen(0,"127.0.0.1",done))
  const before={token:process.env.GITHUB_TOKEN,url:process.env.GITHUB_GRAPHQL_URL}
  try{
    process.env.GITHUB_GRAPHQL_URL="http://127.0.0.1:"+server.address().port+"/graphql"
    process.env.GITHUB_TOKEN="test-token"
    assert.deepEqual((await lookup(["a/one"])).get("a/one"),{name:"a/one",stars:3,branch:"main",sha:sha("1"),release:""})
    assert.equal(seen[0].method,"POST")
    assert.ok(seen[0].query.includes('repository(owner: "a", name: "one")'))
    process.env.GITHUB_TOKEN="wrong"
    assert.deepEqual((await lookup(["a/one"])).get("a/one"),{error:"GitHub answered HTTP 401"})
  }finally{
    for(const [key,value] of [["GITHUB_TOKEN",before.token],["GITHUB_GRAPHQL_URL",before.url]]){
      if(value===undefined)delete process.env[key]; else process.env[key]=value
    }
    await new Promise(done=>server.close(done))
  }
})
test("Refreshed files keep a stable, readable format",()=>{
  assert.equal(versionLabel("","main","0123456789abcdef"),"main · 0123456")
  assert.equal(versionLabel("v1.2","main","0123456789abcdef"),"v1.2")
  // Nothing is lost when the files are written again, and each listing takes one line.
  const written=formatListings(listings)
  assert.deepEqual(JSON.parse(written),listings)
  assert.equal(written.trim().split("\n").length,listings.length+2)
  assert.deepEqual(Object.keys(JSON.parse(written)[0]).slice(0,4),["id","name","summary","category"])
  assert.deepEqual(JSON.parse(formatStars(stars)),stars)
  assert.deepEqual(Object.keys(JSON.parse(formatStars({"b/x":1,"A/y":2,"a/z":3}))),["A/y","a/z","b/x"])
  assert.equal(formatListings([]),"[\n]\n")
})
