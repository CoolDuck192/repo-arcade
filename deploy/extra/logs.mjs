// A read-only Docker Engine API for Dozzle. Each log stream is a separate
// local Node process. No Docker socket, actions, host access or external API.
import {createServer} from "node:http"
import {fork,spawn} from "node:child_process"
import {createHash} from "node:crypto"

const hash=name=>createHash("sha256").update(name).digest("hex")
const names=["arcade-api","image-worker","edge-cache"]
const start=Date.now()
const created=new Date(start).toISOString()
const version={Version:"28.0.0",ApiVersion:"1.48",MinAPIVersion:"1.24",Os:"linux",Arch:"amd64"}
function task(name){
  let step=0,prev=process.cpuUsage(),previousTime=Date.now()
  const tick=()=>{
    const n=++step
    const level=n%17===0?"error":n%7===0?"warn":"info"
    const id=1000+n
    const message={
      "arcade-api":{msg:"GET /api/projects/"+id,status:level==="error"?503:level==="warn"?429:200},
      "image-worker":{msg:level==="error"?"Preview failed":level==="warn"?"Queue delayed":"Preview created",job:id},
      "edge-cache":{msg:level==="error"?"Origin unavailable":level==="warn"?"Cache miss":"Cache hit",path:"/images/"+id+".webp"}
    }[name]
    const now=Date.now(),usage=process.cpuUsage()
    const stats=(time,u)=>({system_cpu_usage:time*1e6,online_cpus:1,cpu_usage:{total_usage:(u.system+u.user)*1000}})
    process.send({
      time:now,stream:level==="error"?2:1,
      text:JSON.stringify({level,...message,sample:true,request_id:id}),
      stats:{read:new Date(now),preread:new Date(previousTime),cpu_stats:stats(now,usage),
        precpu_stats:stats(previousTime,prev),memory_stats:{usage:process.memoryUsage().rss,limit:2**31,stats:{}}}
    })
    prev=usage
    previousTime=now
  }
  tick()
  setInterval(tick,1000+names.indexOf(name)*300)
}

export function logFrame({time,stream,text}){
  const line=Buffer.from(new Date(time).toISOString()+" "+text+"\n")
  const header=Buffer.alloc(8)
  header[0]=stream
  header.writeUInt32BE(line.length,4)
  return Buffer.concat([header,line])
}

function timestamp(value,fallback){
  if(!value)return fallback
  return Number.isFinite(Number(value))?Number(value)*1000:Date.parse(value)
}

function serve(){
  const tasks=names.map(name=>{
    const id=hash(name)
    const child=fork(new URL(import.meta.url),[name])
    const summary={Id:id,Names:["/"+name],Image:"sample/"+name+":local",ImageID:"sha256:"+hash(id),
      Command:"node "+name,Created:Math.floor(start/1000),State:"running",Status:"Up",Ports:[],
      Labels:{"dev.dozzle.group":"Sample services"},HostConfig:{NetworkMode:"none"},NetworkSettings:{Networks:{}},Mounts:[]}
    const history=[],listeners=new Set()
    child.on("message",event=>{
      history.push(event)
      if(history.length>500)history.shift()
      for(const send of listeners)send(event)
    })
    return {summary,history,listeners}
  })
  createServer((req,res)=>{
    const url=new URL(req.url,"http://localhost")
    const path=url.pathname.replace(/^\/v\d+\.\d+/,"")
    const json=data=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(data))}
    if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405);return res.end()}
    if(path==="/_ping"){
      res.setHeader("API-Version",version.ApiVersion)
      res.setHeader("OSType","linux")
      return res.end("OK")
    }
    if(path==="/version")return json(version)
    if(path==="/info")return json({ID:hash("arcade"),Name:"Sample logs",DockerRootDir:"/data",OSType:"linux",
      Driver:"overlay2",ServerVersion:version.Version,Swarm:{LocalNodeState:"inactive"},NCPU:1,MemTotal:2**31})
    if(path==="/containers/json")return json(tasks.map(t=>t.summary))
    if(["/networks","/images/json","/services","/tasks"].includes(path))return json([])
    if(path==="/volumes")return json({Volumes:[]})
    if(path==="/events"){res.writeHead(200,{"Content-Type":"application/json"});return res.flushHeaders()}
    const match=path.match(/^\/containers\/([a-f0-9]{12,64})\/(json|logs|stats)$/)
    const service=match&&tasks.find(t=>t.summary.Id.startsWith(match[1]))
    if(!service){res.statusCode=404;return json({message:"Unavailable in sample session"})}
    const {summary:c,history,listeners}=service
    if(match[2]==="json")return json({...c,Name:c.Names[0],Created:created,
      State:{Status:"running",Running:true,StartedAt:created},Config:{Image:c.Image,Labels:c.Labels,
      Tty:false,Env:["MODE=sample"],Cmd:[c.Command]},HostConfig:{...c.HostConfig,PortBindings:{},RestartPolicy:{}}})
    const stats=match[2]==="stats"
    const query=url.searchParams
    const since=timestamp(query.get("since"),0),until=timestamp(query.get("until"),Infinity)
    const enabled=key=>["1","true"].includes(query.get(key))
    res.writeHead(200,{"Content-Type":stats?"application/json":"application/vnd.docker.raw-stream"})
    res.flushHeaders()
    const send=event=>{
      if(res.destroyed)return
      if(stats)return res.write(JSON.stringify(event.stats)+"\n")
      if(event.time>=since&&event.time<=until&&enabled(event.stream===1?"stdout":"stderr"))res.write(logFrame(event))
    }
    const tail=query.get("tail")
    const count=stats?1:tail===null||tail==="all"?500:Number(tail)
    if(count>0)history.slice(-count).forEach(send)
    if(stats?["0","false"].includes(query.get("stream")):!enabled("follow"))return res.end()
    listeners.add(send)
    res.on("close",()=>listeners.delete(send))
  }).listen(2375,"127.0.0.1",()=>{
    const app=spawn("/dozzle",[],{stdio:"inherit"})
    app.once("exit",code=>process.exit(code??1))
  })
}
if(import.meta.main)names.includes(process.argv[2])?task(process.argv[2]):serve()
