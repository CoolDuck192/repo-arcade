// Repo Arcade adapter for the upstream Web4 Pages Functions. One server per sandbox.
import {randomBytes,createHash} from "node:crypto"
import {readFileSync} from "node:fs"
import {onRequest} from "./upstream/functions/_middleware.js"
import * as session from "./upstream/functions/api/session.js"
import * as posts from "./upstream/functions/api/posts.js"
import * as search from "./upstream/functions/api/search.js"
import * as open from "./upstream/functions/api/open.js"
import * as read from "./upstream/functions/api/read.js"
import * as summary from "./upstream/functions/api/summary.js"
import * as wayback from "./upstream/functions/api/wayback.js"

const readFile=name=>readFileSync(new URL("./upstream/"+name,import.meta.url),"utf8")
const routes=new Map(Object.entries({session,posts,search,open,read,summary,wayback})
  .map(([name,mod])=>["/api/"+name,mod]))

// Keep the upstream files intact. Scope Web4 storage and explanatory text to
// this tab and move inline navigation handlers into the one trusted script.
const html=readFile("apps/site/index.html")
  .replace("<head>","<head>\n<!-- Repo Arcade adaptation of Web4 94ed202. Trial-scoped storage, copy and navigation. -->")
  .replace("robots.txt</a>","robots.txt</a><a href=\"/NOTICE\" target=\"_blank\" rel=\"noopener\">Credits</a><a href=\"/LICENSE\" target=\"_blank\" rel=\"noopener\">Apache 2.0</a>")
  .replaceAll("localStorage","sessionStorage")
  .replaceAll("for 12 hours","for this private trial")
  .replaceAll("Publish to the Human feed","Publish to this trial’s feed")
  .replace("The only new writing on Web4.","Posts here disappear when your Repo Arcade trial ends.")
  .replaceAll("javascript:history.back()","#arcade-back")
  .replace(/ onload="this\.classList\.add\([^)]+\)"/,"")
  .replace("<script>",String.raw`<script>
document.addEventListener("click",event=>{
  if(event.target.closest("a[href=\"#arcade-back\"]")){
    event.preventDefault()
    history.back()
  }
},true)
document.addEventListener("load",event=>{
  if(event.target.matches?.("iframe.vframe"))event.target.classList.add("on")
},true)
`)
const digest=createHash("sha256").update(html.split("<script>")[1].split("</script>")[0]).digest("base64")
const policy=[
  "default-src \x27none\x27","frame-ancestors \x27none\x27","base-uri \x27none\x27",
  "form-action \x27self\x27","script-src \x27sha256-"+digest+"\x27",
  "connect-src \x27self\x27 https://api.stackexchange.com",
  "frame-src https://web.archive.org https://en.wikipedia.org",
  "style-src \x27unsafe-inline\x27 https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src data: https://upload.wikimedia.org https://*.wikipedia.org https://*.sstatic.net https://i.stack.imgur.com"
].join("; ")
const assets=new Map([
  ["/",html],["/index.html",html],["/robots.txt",readFile("apps/site/robots.txt")],
  ["/LICENSE",readFile("LICENSE")],["/NOTICE",readFile("NOTICE")]
])

// Cloudflare KV only needs to persist during this one trial.
export function trialBindings(){
  const entries=new Map()
  return {
    SESSION_SECRET:randomBytes(32).toString("hex"),
    POSTS:{
      async get(key,type){
        const value=entries.get(key)??null
        return type==="json"&&value!==null?JSON.parse(value):value
      },
      async put(key,value){entries.set(key,value)}
    }
  }
}

// Only cache upstream public API results, after the Web4 middleware has run.
export function archiveCache(){
  const entries=new Map()
  return {
    async match(key){
      const saved=entries.get(key.url)
      if(saved && saved.until>Date.now())return new Response(saved.data,{headers:saved.headers})
      entries.delete(key.url)
    },
    async put(key,response){
      const age=Number(/public, max-age=(\d+)/.exec(response.headers.get("cache-control"))?.[1])
      const data=await response.arrayBuffer()
      if(!age||!response.ok||data.byteLength>512*1024)return
      if(entries.size>=32)entries.delete(entries.keys().next().value)
      entries.set(key.url,{data,headers:response.headers,until:Date.now()+1000*age})
    }
  }
}

export async function handle(request,env){
  const {pathname}=new URL(request.url)
  const ctx={request,env,waitUntil:promise=>void promise.catch(()=>{})}
  const response=await onRequest({...ctx,next:async()=>{
    const route=routes.get(pathname)
    if(route){
      const fn=request.method==="POST"?route.onRequestPost:request.method==="GET"?route.onRequestGet:null
      return fn?fn(ctx):new Response(null,{status:405})
    }
    if(request.method!=="GET" || !assets.has(pathname))return new Response(null,{status:404})
    const body=assets.get(pathname)
    return new Response(body,{headers:{"content-type":(body===html?"text/html":"text/plain")+"; charset=utf-8"}})
  }})
  // Never cache private previews on shared proxies or send their URL to archives.
  response.headers.set("cache-control","private, no-store")
  response.headers.set("referrer-policy","no-referrer")
  response.headers.set("x-content-type-options","nosniff")
  response.headers.set("permissions-policy","camera=(), microphone=(), geolocation=()")
  response.headers.set("content-security-policy",policy)
  return response
}
