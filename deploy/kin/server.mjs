import {convexTest} from "convex-test"
import {createServer} from "node:http"
import {readFileSync} from "node:fs"
import {api} from "kin/convex/_generated/api.js"
import schema from "kin/convex/schema.ts"
import {computeLayout} from "kin/src/components/people/graphLayout.ts"

export async function createKin(){
  const db=convexTest(schema,{
    "./_generated/api.js":()=>import("kin/convex/_generated/api.js"),
    "./seed.ts":()=>import("kin/convex/seed.ts"),
    "./feed.ts":()=>import("kin/convex/feed.ts"),
    "./people.ts":()=>import("kin/convex/people.ts"),
    "./graph.ts":()=>import("kin/convex/graph.ts"),
    "./cities.ts":()=>import("kin/convex/cities.ts"),
    "./reminders.ts":()=>import("kin/convex/reminders.ts"),
    "./rsvps.ts":()=>import("kin/convex/rsvps.ts")
  })
  await db.mutation(api.seed.run,{})
  // Anchor the original sample birthday and launch party to this session.
  // Otherwise both eventually disappear from the seven-day feed.
  await db.run(async ctx=>{
    const now=Date.now(),day=86400000
    const date=new Date(now+3*day).toISOString().slice(5,10)
    for(const p of await ctx.db.query("people").collect()){
      if(p.key==="maya")await ctx.db.patch(p._id,{birthday:date+"-1999"})
    }
    for(const u of await ctx.db.query("updates").collect()){
      if(u.kind==="event")await ctx.db.patch(u._id,{eventAt:now+4*day})
      if(u.kind==="trip"){
        const until=now+7*day
        const end=new Date(until).toLocaleDateString("en-US",{timeZone:"UTC",month:"long",day:"numeric"})
        await ctx.db.patch(u._id,{until,text:u.text.replace(/until November \d+/, "until "+end)})
      }
    }
  })
  const graph=await db.query(api.graph.get,{})
  const layout=computeLayout(graph)
  const people=await db.query(api.people.list,{})
  const cities=await db.query(api.cities.counts,{})
  const ids=new Set(people.flatMap(g=>g.people.map(p=>p._id)))
  return async function dispatch(action,data={}){
    if(action==="overview")return {
      people,cities,graph,layout,feed:await db.query(api.feed.today,{}),reminders:await db.query(api.reminders.list,{})
    }
    if(action==="person"&&ids.has(data.id))return db.query(api.people.get,{personId:data.id})
    if(action==="remind"&&ids.has(data.id)&&typeof data.title==="string"&&data.title.length<=120&&
       Number.isSafeInteger(data.fireAt)&&data.fireAt>Date.now()&&data.fireAt<Date.now()+366*86400000){
      return db.mutation(api.reminders.create,{title:data.title,fireAt:data.fireAt,personId:data.id})
    }
    if(action==="rsvp"){
      const {comingUp}=await db.query(api.feed.today,{})
      if(comingUp.some(u=>u.type==="event"&&u.update._id===data.id))
        return db.mutation(api.rsvps.set,{updateId:data.id,going:data.going})
    }
    if(action==="snooze"||action==="complete"){
      const {upcoming}=await db.query(api.reminders.list,{})
      const r=upcoming.find(r=>r._id===data.id)
      if(r)return action==="complete"?db.mutation(api.reminders.complete,{id:r._id}):
        db.mutation(api.reminders.snooze,{id:r._id,until:r.fireAt+86400000})
    }
    throw Error("Invalid request")
  }
}

async function start(){
  const dispatch=await createKin()
  const files=new Map(["index.html","ui.js","style.css"].map((file,i)=>[
    i===0?"/":"/"+file,{type:["text/html","text/javascript","text/css"][i],body:readFileSync(file)}
  ]))
  createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store")
    res.setHeader("Content-Security-Policy","default-src \x27self\x27; style-src \x27self\x27 \x27unsafe-inline\x27; base-uri \x27none\x27; frame-ancestors \x27none\x27")
    const file=files.get(req.url)
    if(req.method==="GET"&&file){
      res.setHeader("Content-Type",file.type+"; charset=utf-8")
      return res.end(file.body)
    }
    if(req.method!=="POST"||!req.url.startsWith("/api/")||req.headers["content-type"]!=="application/json"){
      res.writeHead(404);return res.end()
    }
    try{
      let body=""
      for await(const chunk of req.setEncoding("utf8")){
        body+=chunk
        if(body.length>2000)throw Error("Too large")
      }
      const result=await dispatch(req.url.slice(5),JSON.parse(body))
      res.setHeader("Content-Type","application/json")
      res.end(JSON.stringify(result))
    }catch{res.writeHead(400);res.end()}
  }).listen(8080,"0.0.0.0")
}
if(import.meta.main)await start()
