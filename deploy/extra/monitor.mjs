import {createServer,request} from "node:http"

// The upstream agent can manage a whole system. Only publish its panel,
// password login and read-only monitoring API to the signed preview.
export function allowed(method,path){
  if(method==="POST")return path==="/api/v1/login"
  if(method!=="GET")return false
  if(/^\/api\/v1\/(health|status|metrics|capabilities|process|desk|desk\/preferences|desk\/onboarding|desk\/notifications|desk\/events|alerts|audit|services|containers|history|metrics\/history|system|disks)$/.test(path))return true
  return path==="/"||path==="/build.txt"||/^\/(assets\/[\w.-]+|[\w.-]+\.(js|json|webmanifest|css|png|svg|ico|woff2))$/.test(path)
}

export function start(){
  createServer((req,res)=>{
    if(!allowed(req.method,req.url.split("?")[0])){
      res.writeHead(403,{"Content-Type":"application/json"})
      return res.end(JSON.stringify({error:"Read-only Repo Arcade session"}))
    }
    const upstream=request({host:"127.0.0.1",port:3771,path:req.url,method:req.method,headers:req.headers},response=>{
      res.writeHead(response.statusCode,response.headers)
      response.pipe(res)
    })
    upstream.on("error",()=>{if(!res.headersSent)res.writeHead(503);res.end()})
    req.pipe(upstream)
  }).listen(3770,"0.0.0.0")
}
if(import.meta.main)start()
