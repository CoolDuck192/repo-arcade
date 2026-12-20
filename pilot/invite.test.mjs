import test from "node:test"
import assert from "node:assert/strict"
import {createHash,randomBytes} from "node:crypto"
import {createApp} from "./app.mjs"

test("a temporary invite expires without replacing the primary invite or bypassing the shared quota",async t=>{
  const origin="https://arcade.example"
  const generate=()=>randomBytes(24).toString("base64url")
  const primary=generate(),guest=generate()
  const digest=createHash("sha256").update(guest).digest("hex")
  const expires=Date.now()+3600000
  const id=randomBytes(32).toString("hex")
  async function serve(record){
    const {app,sessions}=createApp({},{origin,invite:primary,temporaryInvite:record,budget:1})
    sessions.boot=async session=>{session.state="ready"}
    const server=app.listen(0,"127.0.0.1")
    await new Promise(resolve=>server.once("listening",resolve))
    t.after(()=>server.close())
    const base="http://127.0.0.1:"+server.address().port
    const start=invite=>fetch(base+"/api/start",{method:"POST",headers:{origin,"Content-Type":"application/json"},
      body:JSON.stringify({id,invite,project:"gnm"})})
    return {base,sessions,start}
  }
  const {base,sessions,start}=await serve(expires+":"+digest)
  for(const invalid of [undefined,null,"",{},generate(),digest])assert.equal((await start(invalid)).status,403)
  const config=await (await fetch(base+"/trial-config")).text()
  assert.ok(!config.includes(guest)&&!config.includes(digest)&&!config.includes(primary))
  const accepted=await start(guest)
  assert.equal(accepted.status,200)
  assert.ok(accepted.headers.get("set-cookie"))
  await sessions.end(id)
  assert.equal((await (await start(primary)).json()).state,"limit")
  for(const record of [undefined,"invalid",(Date.now()-1)+":"+digest,expires+":"+digest+":extra"]){
    const second=await serve(record)
    assert.equal((await second.start(guest)).status,403)
    assert.equal((await second.start(primary)).status,200)
    await second.sessions.end(id)
  }
})
