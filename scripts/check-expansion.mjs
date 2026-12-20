import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {spawnSync} from "node:child_process"
import {plan,profiles} from "../deploy/catalog/plan.mjs"
import releases from "../deploy/catalog/releases.json" with {type:"json"}
import commands from "../deploy/catalog/entrypoints.json" with {type:"json"}
import {estimate} from "./expansion-budget.mjs"
const known=new Set()
const sources=new Set()
let pinned=0
const origins=["github.com","codeberg.org","gitlab.com","ganigeorgiev.com"]
const pattern=/^[0-9a-z.-]+\/[0-9a-z._/-]+@sha256:[0-9a-f]{64}$/
for(const p of profiles){
  assert.match(p.id,/^[a-z0-9-]+$/)
  assert.ok(!p.launch&&!p.pilot&&!known.has(p.id),p.id)
  assert.ok(["ready","isolated","startup","browser","terms","build"].includes(releases[p.id]),p.id)
  assert.ok(Array.isArray(commands[p.id])&&commands[p.id].length>0,p.id)
  known.add(p.id)
  const repo=p.host+"/"+p.repository
  assert.ok(!sources.has(repo)&&origins.includes(p.host),p.id)
  assert.match(p.repository,/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i)
  sources.add(repo)
  assert.match(p.revision,p.id==="pocketbase"?/^[a-f0-9]{64}$/:/^[a-f0-9]{40}$/)
  assert.ok(p.resources.memory===2*p.resources.cpu&&p.resources.disk===10)
  assert.ok(p.port>=1&&p.port<65536&&Number.isInteger(p.port))
  assert.ok(p.services.length>0&&p.summary&&p.name&&p.category&&p.license)
  assert.ok(Boolean(p.image)!==Boolean(p.build))
  if(p.image){assert.ok(Number.isSafeInteger(p.imageBytes)&&p.imageBytes>0);pinned++}
  const doc=plan(p.id)
  assert.equal(doc["x-repo-arcade"].enabled,false)
  assert.equal(doc.networks.default.internal,true)
  for(const service of Object.values(doc.services)){
    if(service.image)assert.match(service.image,pattern)
    assert.equal(service.privileged,undefined)
    assert.equal(service.volumes,undefined)
    assert.equal(service.network_mode,undefined)
    for(const port of service.ports||[])assert.ok(port.startsWith("127.0.0.1:14325:"))
  }
  // Validation reads config only. No pull, build, create, start or Docker daemon connection.
  const input=JSON.stringify(doc)
  const args=["compose","--env-file","/dev/null","-f","-","config","--quiet","--no-interpolate"]
  const result=spawnSync("docker",args,{input,encoding:"utf8"})
  assert.equal(result.status,0,p.id+" "+(result.stderr||result.error))
}
assert.equal(known.size,134)
assert.equal(Object.keys(releases).length,known.size)
assert.equal(pinned,130)
assert.equal(known.has("immich")||known.has("twenty"),false)
const ten=profiles.filter(p=>p.firstBatch)
assert.equal(ten.length,10)
assert.deepEqual([1,2,4].map(n=>profiles.filter(p=>p.resources.cpu===n).length),[60,65,9])
const full=estimate(profiles)
assert.equal(full.monthly.toFixed(2),"56.18")
assert.equal(full.first.toFixed(2),"65.57")
assert.equal(estimate(ten).monthly.toFixed(2),"22.41")
assert.equal(estimate(profiles,{minutes:30}).monthly.toFixed(2),"91.22")
assert.equal(estimate([]).monthly,0)
assert.equal(estimate(profiles,{sessions:10000}).slots,4)
assert.throws(()=>estimate(ten,{sessions:-1}))
assert.throws(()=>plan("../any"))
assert.equal(readFileSync("docs/expansion.csv","utf8").trim().split("\n").length,135)
for(const path of ["docs/expansion.md","docs/expansion.html"]){
 const report=readFileSync(path,"utf8")
 assert.ok(!report.includes("{{")&&!report.includes("/*MODEL*/"))
}
const enabled=Object.values(releases).filter(status=>["ready","isolated"].includes(status))
console.log("134 configurations validated, 130 pinned images, 4 build plans,",enabled.length,"trial registrations. Budget checks passed.")
