import {createServer} from "node:http"
import {archiveCache,handle,trialBindings} from "./adapter.mjs"
import {providers} from "./hosts.mjs"

const env=trialBindings()
globalThis.caches={default:archiveCache()}
const upstream=globalThis.fetch
globalThis.fetch=(url,init)=>{
  const dest=new URL(url)
  if(dest.protocol!=="https:"||!providers.includes(dest.host))throw Error("Unsupported provider")
  return upstream(dest,{...init,redirect:"error",signal:AbortSignal.timeout(16000)})
}

let busy=0
const server=createServer(async(req,res)=>{
  if(++busy>12){busy--;return res.writeHead(429).end()}
  try{
    const method=req.method
    if(!["GET","POST"].includes(method))return res.writeHead(405).end()
    if(!req.url.startsWith("/")||req.url.length>4096)return res.writeHead(400).end()
    if(req.headers["sec-fetch-site"]==="cross-site" && req.url.startsWith("/api/"))
      return res.writeHead(403).end()
    const headers=new Headers()
    for(const key of ["user-agent","authorization","x-web4-agent","content-type"]){
      if(req.headers[key]!==undefined)headers.set(key,req.headers[key])
    }
    let body
    if(method==="POST"){
      if(headers.get("content-type")?.split(";")[0]!=="application/json")return res.writeHead(415).end()
      const chunks=[]
      let bytes=0
      for await(const chunk of req){
        if((bytes+=chunk.length)>512*1024)return res.writeHead(413).end()
        chunks.push(chunk)
      }
      body=Buffer.concat(chunks)
    }
    const request=new Request("https://web4.invalid"+req.url,{method,headers,body})
    const response=await handle(request,env)
    const data=Buffer.from(await response.arrayBuffer())
    res.writeHead(response.status,Object.fromEntries(response.headers))
    res.end(data)
  }catch{
    res.writeHead(500,{"cache-control":"no-store","content-type":"application/json"}).end(JSON.stringify({error:"Unavailable"}))
  }finally{busy--}
})
server.requestTimeout=25000
server.listen(8080,"0.0.0.0")
