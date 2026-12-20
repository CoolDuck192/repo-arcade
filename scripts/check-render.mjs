// Read-only. Never applies Blueprints or connects to a Render workspace.
import {readFileSync} from "node:fs"
import {parse} from "yaml"
import {strict as assert} from "node:assert"
import Ajv from "ajv/dist/2020.js"
import addFormats from "ajv-formats"

const schema = process.argv[2] ? JSON.parse(readFileSync(process.argv[2],"utf8")) :
  await (await fetch("https://render.com/schema/render.yaml.json")).json()
const ajv = new Ajv({strict: false, allErrors:true})
addFormats(ajv)
const validate = ajv.compile(schema)
const monthly = {
  server: {"0.5c-512mb":7,"1c-2g":25, "2c-4g":85, "2c-8g":135, "4c-16g":225},
  postgres: {"0.5c-1g":19}, kv: {"256mb":10}, disk:0.25, dbDisk:0.3,
}
let total = 0
for (const id of ["site","gnm","voice","immich","twenty"]) {
  const path = (id === "site" ? "" : "deploy/"+id+"/")+"render.yaml"
  const cfg = parse(readFileSync(path,"utf8"))
  if(!validate(cfg)) {
    console.error(path,validate.errors.slice(0,6))
    process.exitCode=1
  }
  const all = [...cfg.services,...(cfg.databases??[])]
  const resources = new Map(all.map(r=>[r.name,r]))
  let cost = 0
  for(const s of all) {
    if(s.runtime === "static") continue
    if(s.type === "keyvalue" || !s.type) assert.deepEqual(s.ipAllowList,[])
    if (s.type === "web"){
      assert.equal(s.healthCheckPath,"/_arcade/health")
      assert(s.envVars.some(e=>e.key === "ARCADE_ACCESS" && e.generateValue))
    }
    if (!s.type) cost+=monthly.postgres[s.plan]+s.diskSizeGB*monthly.dbDisk
    else if (s.type === "keyvalue") cost+=monthly.kv[s.plan]
    else cost+=monthly.server[s.plan]+(s.disk?.sizeGB??0)*monthly.disk
    for(const e of s.envVars??[]) {
      const ref=e.fromService??e.fromDatabase
      if (!ref) continue
      const dest=resources.get(ref.name)
      assert(dest && dest.type===ref.type && dest.region===s.region, e.key+" target")
      if (ref.envVarKey && !["RENDER_EXTERNAL_URL","RENDER_EXTERNAL_HOSTNAME"].includes(ref.envVarKey)) assert(dest.envVars.some(v=>v.key===ref.envVarKey))
    }
  }
  assert(Number.isFinite(cost))
  total+=cost
  console.log(id.padEnd(12),"$"+cost.toFixed(2))
}
console.log("Continuous monthly compute and disk estimate in USD before credits and usage: $"+total.toFixed(2))
