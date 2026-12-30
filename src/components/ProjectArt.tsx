import {
  Activity,AudioLines,BookOpen,Box,Boxes,BrainCircuit,BriefcaseBusiness,CalendarDays,Camera,ChartNoAxesCombined,
  Clapperboard,CodeXml,Database,FlaskConical,FolderOpen,Gamepad2,Globe,HeartPulse,House,Layers,MessagesSquare,
  Network,NotebookPen,ShieldCheck,SquareTerminal,Waypoints,Workflow,Wrench, type LucideIcon,
} from "lucide-react"
import type {Project} from "../lib/catalog"

// The picture on a screen follows the words a project is filed under, not a fixed list of category names.
const signs:[RegExp,LucideIcon][]=[
  [/\b(3d|mesh|render|cad)/,Box],
  [/\b(ai|llm|models?|agents?|assistants?|neural|inference|machine learning)\b/,BrainCircuit],
  [/\b(audio|music|voice|speech|podcast|sound)/,AudioLines],
  [/\b(photo|image|camera|gallery)/,Camera],
  [/\b(video|media|stream|movie|film)/,Clapperboard],
  [/\b(games?|emulat|engines?)\b/,Gamepad2],
  [/\b(simulat|benchmark|dataset|test data)/,FlaskConical],
  [/\b(edge|iot|cluster|kubernetes|orchestrat|fog)/,Network],
  [/\b(network|proxy|vpn|dns|routing)/,Waypoints],
  [/\b(monitor|metrics|logs|uptime|observab|analytics|dashboard)/,Activity],
  [/\b(security|password|auth|vault|secret|identity)/,ShieldCheck],
  [/\b(financ|budget|invoic|accounting|money)/,ChartNoAxesCombined],
  [/\b(chat|forum|communit|communicat|messag|mail|help desk)/,MessagesSquare],
  [/\b(reading|rss|feed|books?|bookmark|news|articles?)\b/,BookOpen],
  [/\b(notes?|wiki|docs|document|knowledge|writing)/,NotebookPen],
  [/\b(files?|sync|backup|drive)\b/,FolderOpen],
  [/\b(home|house|recipe|grocer|inventory)/,House],
  [/\b(fitness|health|workout)/,HeartPulse],
  [/\b(calendar|planning|schedul|booking|events?)\b/,CalendarDays],
  [/\b(business|crm|erp|sales|commerce|shop)/,BriefcaseBusiness],
  [/\b(workflow|automation|pipeline)/,Workflow],
  [/\b(productiv|kanban|tasks?|todo)\b/,Layers],
  [/\b(databases?|sql|storage)\b/,Database],
  [/\b(terminal|shell|cli|command line)\b/,SquareTerminal],
  [/\b(websites?|web|cms|blog|search)\b/,Globe],
  [/\b(develop|code|git|editor|api|devops)/,CodeXml],
  [/\b(utilit|tools?)\b/,Wrench],
]
function sign(p:Project){
  for(const text of [p.category,p.name+" "+p.summary]){
    const found=signs.find(([words])=>words.test(text.toLowerCase()))
    if(found)return found[1]
  }
  return Boxes
}
// Four attract screens, chosen by the pinned revision so a project always gets the same one.
function backdrop(seed:number){
  switch(seed%4){
    case 0:return <g>
      {[-3,-2,-1,0,1,2,3].map(i=><path key={i} d={"M140 70L"+(140+i*70)+" 132"}/>)}
      {[70,75,83,95,112].map(y=><path key={y} d={"M0 "+y+"H280"}/>)}
    </g>
    case 1:return <g>
      {[26,52,78,104,130].map(r=><circle key={r} cx="140" cy="66" r={r}/>)}
      <path d="M0 66H280M140 0V132M140 66L262 12"/>
    </g>
    case 2:return <g>
      {Array.from({length:14},(_,i)=>{
        const height=14+((seed>>(i%11))%7)*11
        return <path key={i} d={"M"+(4+i*20)+" 132v-"+height+"h13v"+height}/>
      })}
    </g>
    default:return <g>
      {[[268,122],[212,96],[160,72],[114,52],[74,34]].map(([w,h])=><rect key={w} x={140-w/2} y={66-h/2} width={w} height={h}/>)}
      <path d="M6 5L103 49M274 5L177 49M6 127L103 83M274 127L177 83"/>
    </g>
  }
}
export function ProjectArt({project:p}:{project:Project}){
  const Icon=sign(p)
  const seed=parseInt(p.revision.slice(0,6),16)
  return <span className="project-art" aria-hidden="true">
    <svg viewBox="0 0 280 132" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1.2">{backdrop(seed)}</svg>
    <Icon size={44} strokeWidth={1.5}/>
  </span>
}
