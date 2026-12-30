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
