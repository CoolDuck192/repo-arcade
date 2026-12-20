// Compare upstream membership. Never execute scripts, copy page content into the
// app, change reviewed pins, or start a resource based on external input.
import {profiles} from "../deploy/catalog/plan.mjs"
import live from "../src/data/projects.json" with {type:"json"}

const response=await fetch("https://www.pikapods.com/apps",{signal:AbortSignal.timeout(20000),redirect:"error"})
if(!response.ok)throw Error("Catalog HTTP "+response.status)
const html=await response.text()
const marker="<script>window.__INITIAL_STATE__="
const encoded=html.split(marker)[1]?.split("</script>")[0]
if(!encoded||encoded.length>5000000)throw Error("Review catalog page format")
const list=JSON.parse(JSON.parse(encoded)).pinia?.apps?.list
if(!Array.isArray(list)||list.length===0)throw Error("Missing catalog entries")
const upstream=new Set()
for(const app of list){
  if(!/^[a-z0-9-]+$/.test(app.slug)||upstream.has(app.slug))throw Error("Unexpected app ID")
  upstream.add(app.slug)
}
const running=new Set(live.map(app=>app.id))
const drafts=new Set(profiles.map(app=>app.id))
const missing=[...upstream].filter(id=>!drafts.has(id)&&!running.has(id))
const removed=[...drafts].filter(id=>!upstream.has(id))
console.log("Upstream",upstream.size,"existing",list.filter(app=>running.has(app.slug)).length,
  "drafts",list.filter(app=>drafts.has(app.slug)).length,"missing",missing,"removed",removed)
if(missing.length||removed.length)process.exitCode=1
