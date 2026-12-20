import {readFileSync,writeFileSync} from "node:fs"
import {estimate,defaults,prices} from "./expansion-budget.mjs"
const read=name=>readFileSync(name,"utf8")
const apps=JSON.parse(read("deploy/catalog/apps.json"))
const releases=JSON.parse(read("deploy/catalog/releases.json"))
const initial=apps.filter(p=>p.firstBatch)
const usd=n=>"$"+n.toFixed(2)
const html=read("scripts/expansion-template.html")
  .replace("/*DATA*/",()=>JSON.stringify(apps).replaceAll("<","\\u003c"))
  .replace("/*MODEL*/",()=>read("scripts/expansion-budget.mjs").replaceAll("export ",""))
writeFileSync("docs/expansion.html",html)
function csv(v){const q=String.fromCharCode(34);return q+String(v).replaceAll(q,q+q)+q}
const table=[["App","Batch","Launch status","Category","Source repository","Source revision or archive SHA-256","License metadata","Image or pending build","Port","Stack","vCPU","RAM GiB","Disk GiB","Image size GiB","15 minutes USD","Snapshot allowance USD per month"]]
for(const app of apps){
  const {cpu,memory,disk}=app.resources
  const cost=estimate([app])
  table.push([app.name,app.firstBatch?"First ten":"Later",releases[app.id],app.category,"https://"+app.host+"/"+app.repository,app.revision,app.license,
    app.image||"Build "+app.build,app.port,app.services.join(" + "),cpu,memory,disk,
    app.imageBytes?cost.imageGiB.toFixed(4):"Unknown",cost.perSession.toFixed(5),cost.storage.toFixed(5)])
}
writeFileSync("docs/expansion.csv",table.map(row=>row.map(csv).join(",")).join("\n")+"\n")
const first=estimate(initial),full=estimate(apps)
const scenarios=[0,100,250,1000,10000].map(sessions=>{
  const pilot=estimate(initial,{sessions}),all=estimate(apps,{sessions})
  return "| "+sessions.toLocaleString("en-US")+" | "+usd(pilot.monthly)+" | "+usd(all.monthly)+" | "+usd(estimate(apps,{sessions,minutes:30}).monthly)+" |"
}).join("\n")
const report=read("scripts/expansion-template.md")
  .replace("{{scenarios}}",scenarios)
  .replace("{{pilot}}",initial.map(p=>p.name).join(", "))
  .replace("{{storage}}",usd(full.storage))
  .replace("{{compute}}",usd(full.usage))
  .replace("{{full}}",usd(full.monthly))
  .replace("{{first}}",usd(full.first))
  .replace("{{setup}}",usd(full.setup))
  .replace("{{starter}}",usd(full.monthly+prices.starter))
  .replace("{{small}}",usd(first.monthly))
  .replace("{{small_first}}",usd(first.first))
  .replace("{{bytes}}",full.imageGiB.toFixed(2))
  .replace("{{license}}",String(apps.filter(p=>p.license==="review").length))
  .replace("{{hourly}}",(full.perSession*60/defaults.minutes).toFixed(5))
writeFileSync("docs/expansion.md",report)
console.log("Offline report",apps.length,"additional apps",usd(full.monthly),"monthly",usd(full.first),"first month")
