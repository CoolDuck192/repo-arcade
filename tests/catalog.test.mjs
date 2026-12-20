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
