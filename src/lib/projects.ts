import core from "../data/projects.json" with {type:"json"}
import profiles from "../../deploy/catalog/apps.json" with {type:"json"}
import releases from "../../deploy/catalog/releases.json" with {type:"json"}
import listed from "../data/listings.json" with {type:"json"}
import taxonomy from "../data/categories.json" with {type:"json"}
import starCounts from "../data/stars.json" with {type:"json"}
import {validateCatalog, type Category, type Project} from "./catalog"

const reasons: Record<string,string>={
  terms:"Awaiting confirmation of hosting terms.",
  build:"Pending build. The pinned package could not be prepared.",
  browser:"Pending browser check. The app did not reach a usable screen.",
  startup:"Pending setup. The app or one of its services did not start."
}
const state: Record<string,string>=releases
const additions:Project[]=profiles.map(({id,name,summary,category,language,host,repository,revision,version,external})=>{
  const status=state[id]
  const project={id,name,summary,category,language,host,repository,revision,version}
  if(status!=="ready"&&status!=="isolated")return {...project,pending:reasons[status]??"Pending trial check."}
  const tip=["Start a private, disposable installation. Use sample data only.",
    external?"Remote integrations are unavailable.":"",
    status==="isolated"?"End the session from the launcher when finished.":""].filter(Boolean).join(" ")
  return {...project,pilot:"https://repo-arcade-play.onrender.com/try/"+id,tip}
})
// Listings are source-only entries: no trial build and no launcher request.
const listings:Project[]=(listed as Project[]).map(p=>({...p,listing:true}))
const groups=new Map((taxonomy as Category[]).map(c=>[c.name,c.group]))
const stars:Record<string,number>=starCounts
const all=[...core,...additions.sort((a,b)=>Number(!!a.pending)-Number(!!b.pending)),...listings]
export const projects=validateCatalog(all,taxonomy as Category[]).map(p=>({...p,group:groups.get(p.category),
  ...(Number.isFinite(stars[p.repository])?{stars:stars[p.repository]}:{})}))
// Only categories that hold at least one project, in the order of categories.json.
export const categories:Category[]=(taxonomy as Category[]).filter(c=>projects.some(p=>p.category===c.name))
