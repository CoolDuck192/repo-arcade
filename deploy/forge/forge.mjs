import {createServer} from "node:http"
import {createReadStream,readFileSync} from "node:fs"
import {stat} from "node:fs/promises"
import {extname,resolve,sep} from "node:path"

const types={js:"text/javascript",html:"text/html",css:"text/css",json:"application/json",
  mp3:"audio/mpeg",mp4:"video/mp4",png:"image/png",webp:"image/webp",svg:"image/svg+xml",
  jpg:"image/jpeg",k2d:"application/octet-stream",woff2:"font/woff2",wasm:"application/wasm"}
const root=resolve("pages_dist")
const stageFile=resolve(root,"stage/index.html")
const stage=readFileSync(stageFile,"utf8")
  .replace("</head>","<style>#live-drawer,#more-drawer .more-row:first-child{display:none!important}</style></head>")

createServer(async(req,res)=>{
  res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()")
  res.setHeader("Referrer-Policy","no-referrer")
  res.setHeader("Content-Security-Policy","default-src \x27self\x27; script-src \x27self\x27 \x27unsafe-inline\x27 \x27wasm-unsafe-eval\x27; style-src \x27self\x27 \x27unsafe-inline\x27; img-src \x27self\x27 blob: data:; media-src \x27self\x27 blob:; connect-src \x27self\x27 blob:; worker-src \x27self\x27 blob:; frame-ancestors \x27none\x27")
  try{
    let path=decodeURIComponent(new URL(req.url,"http://localhost").pathname)
    if(path==="/stage"){res.writeHead(302,{Location:"/stage/"});return res.end()}
    if(path.endsWith("/"))path+="index.html"
    const file=resolve(root,"."+path)
    if(!["GET","HEAD"].includes(req.method)||!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error()
    res.setHeader("Content-Type",types[extname(file).slice(1)]||"text/plain")
    if(file===stageFile)return res.end(stage)
    createReadStream(file).on("error",()=>res.destroy()).pipe(res)
  }catch{res.writeHead(404);res.end()}
}).listen(8080,"0.0.0.0")
