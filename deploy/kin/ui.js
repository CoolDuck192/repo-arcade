const $=selector=>document.querySelector(selector)
const esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("\"","&quot;")
const icons={
  Today:"M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  People:"M3 21v-2a6 6 0 0 1 12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m3-4a4 4 0 0 1 0 8m1 3q5 1 4 7",
  Graph:"M7 8l4 8m2 0 4-8M9 6h6M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0m-6 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Cities:"M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Reminders:"M4 17h16l-2-4V9A6 6 0 0 0 6 9v4zM10 20q2 3 4 0"
}
let data,person,current="Today",noticeTimer,loading=0
const date=(ms,options={month:"short",day:"numeric"})=>new Date(ms).toLocaleDateString("en-US",options)
function notify(message){
  $("#notice").textContent=message
  $("#notice").hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$("#notice").hidden=true,3300)
}
async function api(action,args={}){
  const response=await fetch("/api/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(args)})
  if(!response.ok)throw Error("Could not save. Check the details and try again.")
  return response.json()
}
function avatar(p){
  return `<span class="avatar" style="--h:${Number(p.hue)}">${esc(p.name.split(" ").map(s=>s[0]).slice(0,2).join(""))}</span>`
}
function row(p,sub=p.city,tag=""){
  return `<button class="person${p._id===person?._id?" selected":""}" data-person="${p._id}">
    ${avatar(p)}<span class="copy"><strong>${esc(p.name)}</strong><span class="muted">${esc(sub)}</span></span><small>${esc(tag)}</small></button>`
}
function today(){
  return data.feed.comingUp.map(u=>{
    const event=u.type==="event"
    const gift=u.gift?`<details><summary>Gift idea · ${esc(u.gift.product.name)}</summary><div>${esc(u.gift.reason)}</div>
      ${u.gift.alternatives.map(a=>`<div><strong>${esc(a.product.name)}</strong> · ${esc(a.reason)}</div>`).join("")}
      <div class="muted">Preview only. Purchases are off.</div></details>`:""
    return `<article class="card ${u.gift?"featured":""}">
      <div class="row">${row(u.person,event?u.update.place||u.person.city:u.person.city)}
      <span class="badge">${event?date(u.at):u.days===0?"Today":"In "+u.days+" days"}</span></div>
      ${event?`<p>${esc(u.update.text)}</p><p><button class="secondary" data-rsvp="${u.update._id}" aria-pressed="${u.going}">${u.going?"Going ✓":"RSVP"}</button></p>`:
      `<h3>${esc(u.person.name.split(" ")[0])}’s birthday</h3>${gift}`}</article>`
  }).join("")+`<h4>Latest updates</h4><div class="surface">${data.feed.updates.map(u=>row(u.person,u.text,date(u.at))).join("")}</div>`
}
function graph(){
  const {ex:x,ey:y,r,rings}=data.layout
  return `<div class="card"><div class="row"><strong>${data.graph.nodes.length-1} connections</strong><span class="muted">Select any initials</span></div>
    <svg class="map" viewBox="-332 -332 664 664" aria-label="Relationship graph">
    ${rings.map(d=>`<circle r="${d}" fill="none" stroke="#d9dcd2" stroke-dasharray="4 4"/>`).join("")}
    ${data.graph.edges.map(({a,b})=>`<line x1="${x[a]}" y1="${y[a]}" x2="${x[b]}" y2="${y[b]}" stroke="${a?"#b6c9bd":"#ebede7"}" stroke-width="${a?2:1}"/>`).join("")}
    ${data.graph.nodes.map((p,i)=>`<g transform="translate(${x[i]},${y[i]})" ${i?`data-person="${p.id}" tabindex="0" role="button" aria-label="${esc(p.name)}"`:""}>
      <title>${esc(p.name+" · "+p.city)}</title>
      <circle r="${r[i]+5}" stroke-width="3" stroke="${p.id===person._id?"#ab472a":"white"}" fill="hsl(${p.hue},56%,86%)"/>
      <text dy="5" font-size="${i?13:16}" text-anchor="middle">${i?esc(p.initials):"You"}</text></g>`).join("")}
    </svg><p class="muted">Each ring shows how close you are, from your inner circle to people you haven’t seen in a while.</p></div>`
}
function workspace(){
  if(current==="Today")return today()
  if(current==="Graph")return graph()
  if(current==="Cities")return `<div class="cities">${data.cities.cities.map(c=>`<div class="card"><h3>${esc(c.name)}</h3>${c.people.map(p=>row(p,p.reason)).join("")}</div>`).join("")}</div>`
  if(current==="Reminders")return data.reminders.upcoming.map(r=>`<article class="card reminder"><time>${esc(new Date(r.fireAt).toLocaleString())}</time>
      <h3>${esc(r.title)}</h3>${row(r.person,"Reminder · "+r.status)}
      <div><button class="secondary" data-snooze="${r._id}">Snooze a day</button><button class="primary" data-complete="${r._id}">Done</button></div></article>`).join("")||
      `<div class="card"><h3>All caught up</h3><p>Choose a contact and add a reminder to see it here.</p></div>`
  const query=$("#search").value.trim().toLowerCase()
  const results=data.people.flatMap(g=>g.people).filter(p=>(p.name+" "+p.city).toLowerCase().includes(query))
  return `<div class="surface">${results.map(p=>row(p)).join("")||"<p class=\"card\">No matches. Try a different name or city.</p>"}</div>`
}
function profile(){
  const p=person
  $("#profile").innerHTML=`${avatar(p)}<h3>${esc(p.name)}</h3><p>${esc(p.role)}</p>
    <p class="muted">${esc(p.currentCity)} · Birthday in ${p.birthdayIn} days</p>
    <div>${p.interests.map(i=>`<span class="pill">${esc(i)}</span>`).join("")}</div>
    ${p.note?`<p class="muted">${esc(p.note)}</p>`:""}
    <h4>Stay in touch</h4>
    <form><input name="title" required maxlength="120" aria-label="Reminder text" value="Catch up with ${esc(p.name.split(" ")[0])}">
      <select aria-label="Remind me" name="days"><option value="1">Tomorrow</option><option value="3">In three days</option><option value="7">Next week</option></select>
      <button type="submit" class="primary">Add reminder</button></form>
    <h4>Recent activity</h4>${p.updates.map(u=>`<article><time>${date(u.at)} · ${esc(u.source)}</time><p>${esc(u.text)}</p></article>`).join("")||"<p>No updates yet.</p>"}`
  $("#profile").scrollTop=0
}
function render(){
  $("nav").innerHTML=Object.entries(icons).map(([key,path])=>`<button data-page="${key}" aria-current="${current===key?"page":"false"}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${key}</button>`).join("")
  $("#title").textContent=current
  $("#eyebrow").textContent=current==="Today"?date(Date.now(),{weekday:"long",month:"long",day:"numeric"}):"Alex’s circle"
  $("#body").innerHTML=workspace()
}
function go(view){
  current=view
  if(current!=="People")$("#search").value=""
  render()
  window.scrollTo(0,0)
}
async function select(id){
  const request=++loading
  const next=await api("person",{id})
  if(request!==loading)return
  person=next
  profile()
  document.querySelectorAll("[data-person]").forEach(el=>{
    if(el.matches("g"))el.querySelector("circle").setAttribute("stroke",el.dataset.person===id?"#ab472a":"white")
    else el.classList.toggle("selected",el.dataset.person===id)
  })
}
async function save(action,args,message){
  await api(action,args)
  data=await api("overview")
  if(action==="remind")go("Reminders")
  else render()
  notify(message)
}
document.addEventListener("click",async e=>{
  const el=e.target.closest("button,[data-person]")
  if(!el||!data)return
  const d=el.dataset
  try{
    if(d.page)go(d.page)
    else if(d.person)await select(d.person)
    else if(d.rsvp)await save("rsvp",{id:d.rsvp,going:el.getAttribute("aria-pressed")!=="true"},"RSVP updated")
    else if(d.snooze)await save("snooze",{id:d.snooze},"Snoozed for one day")
    else if(d.complete)await save("complete",{id:d.complete},"Reminder completed")
  }catch(err){notify(err.message)}
})
document.addEventListener("keydown",e=>{
  if(e.target.matches("g[role=button]")&&[" ","Enter"].includes(e.key)){
    e.preventDefault()
    select(e.target.dataset.person).catch(err=>notify(err.message))
  }
})
document.addEventListener("submit",async e=>{
  e.preventDefault()
  const form=e.target
  const {title,days}=Object.fromEntries(new FormData(form))
  form.querySelector("button").disabled=true
  try{
    await save("remind",{title,id:person._id,fireAt:Date.now()+Number(days)*86400000},"Reminder saved for this session")
  }catch(err){notify(err.message)}
  finally{form.querySelector("button").disabled=false}
})
$("#search").oninput=()=>{if(data)go("People")}
try{
  data=await api("overview")
  await select(data.feed.comingUp[0]?.person._id||data.people[0].people[0]._id)
  render()
}catch{$("#body").textContent="Could not load Kin. Refresh this page or start a new session."}
