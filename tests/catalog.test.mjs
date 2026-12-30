import { test } from "node:test"
import assert from "node:assert/strict"
import { matchProjects, validateCatalog, parseCommand, commands, usage, nearestCommands, palette, paletteLimit,
  pickName, findProject, groupNames, topScores, scoreDigits, themes } from "../src/lib/catalog.ts"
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

const sample=[
  {id:"alpha",name:"Alpha Desk",summary:"Answer support mail.",category:"Help desk",group:"Apps",language:"Go",repository:"a/alpha",pending:"Pending build."},
  {id:"beta",name:"Beta",summary:"Train a small model on your own desk.",category:"Models",group:"AI",language:"Python",repository:"b/beta",listing:true,origin:"GitHub trending",stars:900},
  {id:"gamma",name:"Gamma Photos",summary:"Sort photos.",category:"Photos",group:"Apps",language:"Rust",repository:"c/gamma",pilot:"https://play.example/try/gamma",stars:12},
  {id:"delta",name:"Delta",summary:"Chart a budget.",category:"Models",group:"AI",language:"Go",repository:"d/delta",pilot:"https://play.example/try/delta",stars:4321},
]
const sampleCategories=[{name:"Help desk",group:"Apps",summary:""},{name:"Photos",group:"Apps",summary:""},{name:"Models",group:"AI",summary:""}]
const context={projects:sample,categories:sampleCategories}

test("Every command and alias parses to its own action when typed with a slash",()=>{
  const expected=["run","search","category","group","trials","top","list","grid","random","saved","theme","explore","help"]
  assert.deepEqual(commands.map(c=>c.name),expected)
  const taken=new Set()
  for(const spec of commands){
    for(const word of [spec.name,...spec.aliases]){
      assert.ok(!taken.has(word),"Two commands answer to "+word)
      taken.add(word)
      assert.deepEqual(parseCommand("/"+word),{action:spec.name,value:""})
      assert.deepEqual(parseCommand("  /"+word.toUpperCase()+"   Two  Words "),{action:spec.name,value:spec.arg?"two words":""})
    }
  }
  for(const [alias,name] of [["open","run"],["find","search"],["ls","explore"],["clear","explore"],["floor","group"],["?","help"]]){
    assert.equal(parseCommand("/"+alias).action,name)
  }
  assert.deepEqual(parseCommand("/run immich"),{action:"run",value:"immich"})
  assert.deepEqual(parseCommand("/category 3D & AI"),{action:"category",value:"3d & ai"})
  assert.deepEqual(parseCommand("/ theme amber"),{action:"theme",value:"amber"})
  assert.deepEqual(parseCommand("/trials please"),{action:"trials",value:""})
})
test("An unknown slash command is reported with the nearest commands and is never a search",()=>{
  assert.deepEqual(parseCommand("/foo"),{action:"unknown",value:"foo",suggestions:["help"]})
  assert.deepEqual(parseCommand("/tpo"),{action:"unknown",value:"tpo",suggestions:["top"]})
  assert.deepEqual(parseCommand("/trails now"),{action:"unknown",value:"trails",suggestions:["trials"]})
  assert.equal(parseCommand("/serach photos").suggestions[0],"search")
  assert.deepEqual(parseCommand("/zzzzzzzz"),{action:"unknown",value:"zzzzzzzz",suggestions:["help"]})
  assert.deepEqual(parseCommand("/"),{action:"none",value:""})
  assert.deepEqual(parseCommand(" /  "),{action:"none",value:""})
  for(const word of ["foo","trails","cat","play","x","runn","tint","categories"]){
    const parsed=parseCommand("/"+word+" immich")
    assert.equal(parsed.action,"unknown",word)
    assert.ok(parsed.suggestions.length>=1&&parsed.suggestions.length<=3)
    for(const name of parsed.suggestions) assert.ok(commands.some(c=>c.name===name))
  }
  assert.deepEqual(nearestCommands("exlpore"),["explore"])
  assert.ok(nearestCommands("sav").includes("saved"))
})
test("Text without a slash searches unless it is an older command that cannot be mistaken for one",()=>{
  assert.deepEqual(parseCommand("run immich"),{action:"run",value:"immich"})
  assert.deepEqual(parseCommand("Open Web UI"),{action:"run",value:"web ui"})
  assert.deepEqual(parseCommand("find photos"),{action:"search",value:"photos"})
  assert.deepEqual(parseCommand("theme AMBER"),{action:"theme",value:"amber"})
  for(const [word,action] of [["help","help"],["?","help"],["ls","explore"],["explore","explore"],["clear","explore"],["saved","saved"],["random","random"]]){
    assert.deepEqual(parseCommand(" "+word+" "),{action,value:""})
  }
  for(const text of ["top","list","grid","trials","category audio","group apps","floor 2","help desk","theme park","theme",
    "run","open","saved searches","random walk","photos","Self-hosted","search","cat /tmp","a/b"]){
    assert.deepEqual(parseCommand("  "+text+" "),{action:"search",value:text},text)
  }
})
test("The palette lists, filters and completes commands and their values",()=>{
  assert.deepEqual(palette("photos",context),{open:false,unknown:false,note:"",options:[]})
  const all=palette("/",context)
  assert.deepEqual(all.options.map(o=>o.label),commands.map(c=>"/"+c.name))
  assert.deepEqual(all.options.map(o=>o.run),commands.map(c=>!c.arg))
  for(const option of all.options) assert.ok(option.detail.length>10)
  assert.equal(all.options[0].text,"/run ")
  assert.equal(all.options[0].hint,"<project>")
  assert.match(all.options[0].detail,/also \/open/)
  assert.deepEqual(palette("/t",context).options.map(o=>o.label).slice(0,3),["/trials","/top","/theme"])
  assert.deepEqual(palette("/TH",context).options.map(o=>o.label),["/theme"])
  assert.deepEqual(palette("/ls",context).options.map(o=>o.label),["/explore"])
  assert.deepEqual(palette("/trials",context).options.map(o=>[o.text,o.run]),[["/trials",true]])
  assert.deepEqual(palette("/trials extra",context).options.map(o=>o.text),["/trials"])
  const unknown=palette("/trails",context)
  assert.equal(unknown.unknown,true)
  assert.match(unknown.note,/Unknown command \/trails/)
  assert.deepEqual(unknown.options.map(o=>o.label),["/trials"])
  assert.equal(palette("/foo bar",context).unknown,true)

  const run=palette("/run ",context)
  assert.deepEqual(run.options.map(o=>o.label),["Gamma Photos","Delta","Alpha Desk","Beta"])
  assert.deepEqual(run.options.map(o=>o.text),["/run gamma","/run delta","/run alpha","/run beta"])
  assert.match(run.options[0].detail,/Free trial/)
  assert.match(run.options[2].detail,/Pending/)
  assert.match(run.options[3].detail,/Source only/)
  assert.deepEqual(palette("/open desk",context).options.map(o=>o.text),["/open alpha","/open beta"])
  assert.deepEqual(palette("/run beta",context).options.map(o=>o.label),["Beta"])
  assert.equal(palette("/run nothing here",context).options.length,0)
  assert.match(palette("/run nothing here",context).note,/No project matches/)
  const many=Array.from({length:paletteLimit+5},(_,i)=>({...sample[2],id:"p"+i,name:"Project "+i}))
  const capped=palette("/run project",{projects:many,categories:sampleCategories})
  assert.equal(capped.options.length,paletteLimit)
  assert.match(capped.note,new RegExp("Showing "+paletteLimit+" of "+many.length))

  assert.deepEqual(palette("/theme ",context).options.map(o=>o.text),themes.map(t=>"/theme "+t.toLowerCase()))
  assert.deepEqual(palette("/theme am",context).options.map(o=>o.label),["Amber"])
  assert.equal(palette("/theme purple",context).options.length,0)
  assert.deepEqual(palette("/category ",context).options.map(o=>o.label),["All","Help desk","Photos","Models"])
  assert.match(palette("/category ",context).options[3].detail,/AI · 2 projects/)
  assert.deepEqual(palette("/category pho",context).options.map(o=>o.text),["/category photos"])
  assert.deepEqual(palette("/group ",context).options.map(o=>o.label),["All","Apps","AI"])
  assert.match(palette("/group ",context).options[1].detail,/2 categories · 2 projects/)
  assert.deepEqual(palette("/floor ai",context).options.map(o=>o.text),["/floor ai"])
  assert.equal(palette("/search ",context).options.length,0)
  assert.deepEqual(palette("/search desk",context).options.map(o=>[o.text,o.detail]),[["/search desk","2 matching projects"]])
  for(const text of ["/","/run ","/theme ","/category ","/group ","/search desk","/t"]){
    for(const option of palette(text,context).options){
      const parsed=parseCommand(option.text)
      assert.notEqual(parsed.action,"unknown",option.text)
      assert.notEqual(parsed.action,"none",option.text)
    }
  }
})
test("Names resolve exactly first, then only when one name fits",()=>{
  const names=["Help desk","Photos","Models","Photo tools"]
  assert.equal(pickName(names,"  PHOTOS "),"Photos")
  assert.equal(pickName(names,"mod"),"Models")
  assert.equal(pickName(names,"desk"),"Help desk")
  assert.equal(pickName(names,"photo"),undefined)
  assert.equal(pickName(names,""),undefined)
  assert.equal(findProject(sample,"GAMMA").id,"gamma")
  assert.equal(findProject(sample,"alpha desk").id,"alpha")
  assert.equal(findProject(sample,"budget").id,"delta")
  assert.equal(findProject(sample,"desk"),undefined)
  assert.equal(findProject(sample,""),undefined)
  assert.deepEqual(groupNames(sampleCategories),["Apps","AI"])
})
test("Top scores sort by stars and keep unscored projects in order at the end",()=>{
  assert.deepEqual(topScores(sample).map(p=>p.id),["delta","beta","gamma","alpha"])
  assert.deepEqual(topScores([sample[0],{...sample[0],id:"other"}]).map(p=>p.id),["alpha","other"])
  assert.deepEqual(sample.map(p=>p.id),["alpha","beta","gamma","delta"])
  assert.deepEqual(scoreDigits(4321),{zeros:"00",digits:"4321"})
  assert.deepEqual(scoreDigits(0),{zeros:"00000",digits:"0"})
  assert.deepEqual(scoreDigits(1234567),{zeros:"",digits:"1234567"})
  assert.equal(usage(commands[0]),"/run <project>")
  assert.equal(usage(commands.find(c=>c.name==="trials")),"/trials")
})
