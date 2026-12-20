import express from "express"
import { createHash, timingSafeEqual } from "node:crypto"
import { fileURLToPath } from "node:url"
import { Sessions } from "./sessions.mjs"
import { projects } from "./config.mjs"
import { renderTake,takeLimit,textLimit,sampleLimit } from "./voice.mjs"
import { desktopRequest } from "./argus.mjs"

const assets = fileURLToPath(new URL("./ui",import.meta.url))
const site = fileURLToPath(new URL("../dist-pilot",import.meta.url))
const files = new Set(["/play","/mesh","/expressions","/static/viewer.js",
  "/static/three.module.js","/static/three.core.js","/static/THREE-LICENSE"])
function equal(a,b) {
  return typeof a==="string" && Buffer.byteLength(a)===Buffer.byteLength(b) &&
    timingSafeEqual(Buffer.from(a),Buffer.from(b))
}

function temporaryInviteMatches(code,record,now) {
  if(typeof code!=="string" || code.length<24 || typeof record!=="string")return false
  const match=/^([0-9]{13}):([a-f0-9]{64})$/.exec(record)
  return Boolean(match && now<Number(match[1]) &&
    equal(createHash("sha256").update(code).digest("hex"),match[2]))
}

export function createApp(client, {origin, invite, temporaryInvite, budget=3, local=false,
  enabled=Object.keys(projects),elevenKey=""}) {
  if(new URL(origin).origin !== origin) throw Error("Set the exact pilot origin")
  if(!local && (!origin.startsWith("https://") || (client && (!invite || invite.length<24))))
    throw Error("Set HTTPS origin and a private ARCADE_INVITE")
  if(!Number.isSafeInteger(budget) || budget<1 || budget>20) throw Error("Invalid trial limit")
  const sessions = new Sessions(client,{budget})
  const available=project=>Boolean(client)&&typeof project==="string"&&Object.hasOwn(projects,project)&&enabled.includes(project)
  const app = express()
  app.disable("x-powered-by")
  app.disable("etag")
  const secure = origin.startsWith("https://")
  const cookieName = secure ? "__Host-arcade-trial" : "arcade-trial"
  const cookieOptions = {path:"/", sameSite:"strict", httpOnly:true,secure}
  let attempts = []

  app.use((req,res,next)=>{
    res.set({"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"SAMEORIGIN"})
    if(req.method==="POST" && req.headers.origin!==origin) return res.sendStatus(403)
    next()
  })
  app.get("/healthz",(_req,res)=>res.json({status:"ok",configured:Boolean(client)}))
  app.use("/api",express.json({limit:"3kb"}),(req,res,next)=>{
    res.set("Cache-Control","private, no-store")
    if(!client) return res.sendStatus(503)
    if(req.method!=="POST" || typeof req.body?.id!=="string" || !/^[a-f0-9]{64}$/.test(req.body.id))
      return res.sendStatus(400)
    next()
  })
  app.post("/api/start",(req,res)=>{
    const now=Date.now()
    attempts=attempts.filter(t=>now-t<60_000)
    if(attempts.length>=20) return res.sendStatus(429)
    attempts.push(now)
    if(invite && !equal(req.body.invite,invite) &&
        !temporaryInviteMatches(req.body.invite,temporaryInvite,now)) return res.sendStatus(403)
    const project=req.body.project ?? "gnm"
    if(!available(project)) return res.sendStatus(503)
    const result=sessions.start(req.body.id,project)
    if(["preparing","loading","ready"].includes(result.state)) {
      res.cookie(cookieName,req.body.id,{...cookieOptions,maxAge:30*60_000})
    }
    res.json(result)
  })
  app.post("/api/status",(req,res)=>res.json(sessions.touch(req.body.id)))
  function authorized(req,project) {
    const s=sessions.active
    return s && s.project===project && !s.ending && s.state==="ready" && sessions.clock()<s.deadline &&
      req.headers.cookie?.split("; ").includes(cookieName+"="+s.id) ? s : null
  }
  app.post(["/api/desktop/frame","/api/desktop/input"],(req,res)=>{
    const s=authorized(req,"argus")
    if(!s||s.id!==req.body.id) return res.sendStatus(403)
    return desktopRequest(s,req,res)
  })
  app.post("/api/voice",(req,res)=>{
    const s=authorized(req,"voicestudio")
    if(!s||s.id!==req.body.id) return res.sendStatus(403)
    return renderTake(s,req.body,elevenKey,res)
  })
  // Only full web applications use a short-lived, single-port URL in a separate tab.
  app.post("/api/open",(req,res)=>{
    const project=sessions.active?.project
    const s=authorized(req,project)
    if(!s||!projects[project]?.native||s.id!==req.body.id) return res.sendStatus(403)
    res.json({url:new URL(projects[project].path||"/",s.preview.url).href,login:s.login})
  })
  app.post("/api/end",(req,res)=>{
    void sessions.end(req.body.id)
    if(req.headers.cookie?.split("; ").includes(cookieName+"="+req.body.id)) res.clearCookie(cookieName,cookieOptions)
    res.json({state:"ending"})
  })
  // GNM uses fixed viewer routes. Its preview URL stays on the server.
  app.use(express.raw({type:"multipart/form-data",limit:6_010_000}),async(req,res,next)=>{
    const photo = req.method==="POST" && req.path==="/predict"
    if(!photo && !(req.method==="GET" && files.has(req.path))) return next()
    const s=authorized(req,"gnm")
    if(!s) return res.sendStatus(403)
    if(photo && !Buffer.isBuffer(req.body)) return res.sendStatus(400)
    if(req.originalUrl.length>512) return res.sendStatus(414)
    const addr = new URL(s.preview.url)
    addr.pathname=req.path==="/play" ? "/" : req.path
    if(req.path==="/mesh") {
      const values=new URL(req.originalUrl,origin).searchParams
      for(const key of ["expression","seed","intensity"]) if(values.has(key)) addr.searchParams.set(key,values.get(key))
    }
    const headers={"X-Daytona-Skip-Preview-Warning":"true"}
    if(photo) headers["Content-Type"]=req.headers["content-type"]
    res.set("Cache-Control","private, no-store")
    res.set("Content-Security-Policy","default-src \x27self\x27; style-src \x27unsafe-inline\x27; frame-ancestors \x27self\x27")
    try {
      const result=await fetch(addr,{method:req.method,headers,body:photo?req.body:undefined,
        signal:AbortSignal.timeout(90_000),redirect:"error"})
      if(!result.ok && result.status!==422 && result.status!==413) {
        await result.body?.cancel()
        return res.sendStatus(502)
      }
      res.status(result.status).set("Content-Type",result.headers.get("content-type")||"application/octet-stream")
      res.send(Buffer.from(await result.arrayBuffer()))
    } catch { res.sendStatus(502) }
  })
  app.get("/try/:project",(req,res)=>{
    if(!Object.hasOwn(projects,req.params.project)) return res.sendStatus(404)
    res.set("Content-Security-Policy","default-src \x27self\x27; media-src blob:; frame-ancestors \x27none\x27; base-uri \x27none\x27; form-action \x27self\x27")
    res.sendFile("index.html",{root:assets})
  })
  app.get("/trial-config",(req,res)=>{
    const project=req.query.project ?? "gnm"
    if(typeof project!=="string" || !Object.hasOwn(projects,project)) return res.sendStatus(404)
    const {profile,detached}=projects[project]
    res.set({"Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}).json({
      project,invite:Boolean(invite),configured:available(project),
      ...(profile?{meta:{name:profile.name,repo:profile.repository,host:profile.host,intro:profile.summary,detached}}:{}),
      ...(project==="voicestudio"?{speech:Boolean(elevenKey),takeLimit,textLimit,sampleLimit}:{})
    })
  })
  app.use("/pilot",express.static(assets,{index:false}))
  if(!local) app.get("/",(_req,res)=>res.redirect("https://repo-arcade.onrender.com/"))
  app.use(express.static(site,{index:"index.html"}))
  app.use(express.static(fileURLToPath(new URL("../public",import.meta.url)),{index:false}))
  app.use((err,_req,res,_next)=>{ res.sendStatus(err.status===413?413:400) })
  return {app,sessions}
}
