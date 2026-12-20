import {
  AudioLines,BookOpen,Boxes,BriefcaseBusiness,CalendarDays,Camera,ChartNoAxesCombined,CodeXml,
  Database,FileCode2,FolderOpen,Globe,HeartPulse,House,KeyRound,Layers,MessagesSquare,
  NotebookPen,Radio,Rss,Server,ShieldCheck,SquareTerminal,Workflow, type LucideIcon,
} from "lucide-react"
import type {Project} from "../lib/catalog"
import type {CSSProperties} from "react"

const icons:Record<string,LucideIcon>={
  Development:SquareTerminal,Finance:ChartNoAxesCombined,Communication:MessagesSquare,
  Reading:BookOpen,Media:AudioLines,Monitoring:Radio,Notes:NotebookPen,Photography:Camera,
  Business:BriefcaseBusiness,Productivity:Layers,Security:ShieldCheck,Websites:Globe,Files:FolderOpen,
  Home:House,Fitness:HeartPulse,Planning:CalendarDays,
  n8n:Workflow,activepieces:Workflow,pocketbase:Database,nocodb:Database,baserow:Database,
  "code-server":FileCode2,bytestash:CodeXml,beszel:Server,freshrss:Rss,miniflux:Rss,vaultwarden:KeyRound,
}
const colors=["#88ffd5","#c2a2ff","#ffbb87","#89d4ff","#ffd979","#ffa5ce"]
export function ProjectArt({project:p}:{project:Project}){
  const Icon=icons[p.id]||icons[p.category]||Boxes
  const seed=parseInt(p.revision.slice(0,5),16)
  const style={"--ink":colors[seed%colors.length]} as CSSProperties
  return <span className="project-art" style={style} aria-hidden="true">
    <svg viewBox="0 0 280 128" fill="none" stroke="currentColor" strokeWidth="1.3">
      {[-1,1].map(side=><g key={side} transform={"translate(140 64) scale("+side+" 1)"}>
        {[-2,-1,0,1,2].map(i=>{
          const end=71+((seed>>(i+2))%53)
          const y=i*16
          return <g key={i}><path d={"M28 "+i*8+" h18 l"+Math.abs(i)*8+" "+i*8+" H"+end}/>
            <rect x={end} y={y-2} width="4" height="4" fill="currentColor"/></g>
        })}
      </g>)}
    </svg>
    <span className="chip"><Icon size={34} strokeWidth={1.65}/></span>
  </span>
}
