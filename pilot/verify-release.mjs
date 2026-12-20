import { randomBytes } from "node:crypto"
import { setTimeout as wait } from "node:timers/promises"

// An operator can opt in for one specific revision and a short start window.
// Never schedule a billable check on ordinary deploys, health checks or cold starts.
export function shouldVerify({ARCADE_VERIFY_RELEASE: flag, RENDER_GIT_COMMIT: revision}, now=Date.now()){
  if(!flag || !revision || !/^[0-9a-f]{40}$/.test(revision)) return false
  const [commit,deadline,target="fider",...extra]=flag.split("@")
  const remaining=Number(deadline)-now
  return extra.length===0 && ["fider","argus","proof-of-humanity","serverbox"].includes(target) && commit===revision && remaining>0 && remaining<=180_000
}

export function verificationTarget(env){
  if(!shouldVerify(env))return null
  return env.ARCADE_VERIFY_RELEASE.split("@")[2]??"fider"
}

// Exercise the ordinary invite, cookie, proxy and teardown routes inside the launcher.
// No user credentials, cookies, preview URLs or provider errors belong in the result.
export async function verifyRelease(server,sessions,origin,invite,project="gnm"){
  const address=server.address()
  if(!address || typeof address==="string" || sessions.active) return "skipped"
  const base="http://127.0.0.1:"+address.port
  const id=randomBytes(32).toString("hex")
  const post=async (action,body={},sessionCookie)=>{
    const response=await fetch(base+"/api/"+action,{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
      headers:{"Content-Type":"application/json",origin,...(sessionCookie?{cookie:sessionCookie}:{})},body:JSON.stringify({id,...body})
    })
    if(!response.ok) throw Error("Unavailable")
    if(action==="desktop/frame")return {data:Buffer.from(await response.arrayBuffer())}
    if(action==="desktop/input")return {data:response.status}
    return {data:await response.json(),cookie:response.headers.get("set-cookie")?.split(";")[0]}
  }
  let phase="invite"
  let result
  try {
    const {data,cookie}=await post("start",{invite,project})
    if(data.state!=="preparing" || !cookie) throw Error("Start unavailable")
    phase="provisioning"
    const deadline=Date.now()+440_000
    let state=data.state
    while(state==="preparing" || state==="loading"){
      if(Date.now()>=deadline) throw Error("Timed out")
      await wait(1500)
      state=(await post("status")).data.state
    }
    if(state!=="ready") throw Error("Session unavailable")
    phase="viewer"
    if(project==="argus"){
      const {data:frame}=await post("desktop/frame",{},cookie)
      if(frame.length<10000||frame[0]!==255||frame[1]!==216)throw Error("Missing desktop")
      phase="desktop input"
      const {data:status}=await post("desktop/input",{input:{type:"move",x:300,y:150}},cookie)
      if(status!==204)throw Error("No input")
      result="passed Windows desktop"
    }else if(project==="proof-of-humanity"){
      const {data:link}=await post("open",{},cookie)
      const check=(path,headers={})=>fetch(new URL(path,link.url),{
        headers:{"X-Daytona-Skip-Preview-Warning":"true",...headers},redirect:"error",signal:AbortSignal.timeout(12000)
      })
      const robots=await check("/robots.txt")
      if(!robots.ok||robots.headers.get("x-web4-protocol")!=="web4/0.4"||!(await robots.text()).includes("Disallow: /"))
        throw Error("Web4 unavailable")
      phase="Web4 protection"
      const agent=await check("/",{"x-web4-agent":"Repo Arcade release check"})
      const feed=await check("/api/posts")
      if(agent.status!==403||!(await agent.text()).includes("E_AGENT_BLOCKED")||
         feed.status!==401||(await feed.json()).error!=="E_NOT_HUMAN")throw Error("Web4 gate unavailable")
      result="passed Web4 app and gate"
    }else if(["hedgedoc","fider","serverbox"].includes(project)){
      const {data:link}=await post("open",{},cookie)
      if(project==="serverbox"&&!link.login?.password)throw Error("Missing trial password")
      let url=new URL(link.url)
      for(let n=0;n<5;n++){
        const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:"manual",
          headers:{"X-Daytona-Skip-Preview-Warning":"true"}})
        if(response.ok&&(await response.text()).toLowerCase().includes(project)){
          result="passed private app"
          break
        }
        const next=response.headers.get("location")
        await response.body?.cancel().catch(()=>{})
        if(!next||new URL(next,url).origin!==url.origin)throw Error("Unexpected preview")
        url=new URL(next,url)
      }
      if(!result)throw Error("Missing preview")
    }else{
      const get=async path=>{
        const response=await fetch(base+path,{redirect:"error",headers:{cookie},signal:AbortSignal.timeout(30000)})
        if(!response.ok) throw Error("Proxy failed")
        return response
      }
      if(!(await (await get("/play")).text()).includes("GNM Head")) throw Error("Missing viewer")
      phase="expression"
      const mesh=Buffer.from(await (await get("/mesh?expression=HAPPY&seed=42&intensity=0.85")).arrayBuffer())
      // The GNM adapter emits a vertex count and a triangle count, both composed of 3 x 32-bit values.
      const vertices=mesh.readUInt32LE(0), triangles=mesh.readUInt32LE(4)
      if(!vertices || !triangles || mesh.length!==8+(vertices+triangles)*12) throw Error("Incomplete mesh")
      result="passed "+vertices+" vertices "+triangles+" triangles"
    }
  } catch {
    result="failed at "+phase
  } finally {
    await post("end").catch(()=>{})
    await sessions.end(id)
  }
  return sessions.active?.id===id ? "cleanup pending" : result
}
