// Explicit operator command. Never run this in the catalog build or the launch API.
import { Daytona } from "@daytonaio/sdk"
import { readFileSync } from "node:fs"
import { directory, region, snapshot } from "./config.mjs"

async function build(client) {
  const found = await client.snapshot.list({ limit: 100 })
  if(found.items.some(s => s.name === snapshot)) throw Error("Snapshot already exists")
  const machine = await client.create({
    snapshot: "daytona-large", target: region, public: false, ephemeral: true,
    autoStopInterval: 10, autoPauseInterval: 0, ttlMinutes: 24,
    labels: {app:"repo-arcade", project:"gnm", role:"builder"}
  }, { timeout: 100 })
  try {
    const init = await machine.process.executeCommand("mkdir -p " + directory + "/static")
    if(init.exitCode !== 0) throw Error("Builder directory unavailable")
    // Explicit allowlist. No source checkout credentials, local environment or user data.
    for (const path of ["daytona/prepare.sh", "daytona/environment.sh", "daytona/start.sh",
      "gnm/app/index.html", "gnm/app/main.py", "gnm/app/static/viewer.js"]) {
      const file = readFileSync(new URL("../deploy/" + path, import.meta.url))
      await machine.fs.uploadFile(file, directory + "/" + path.replace(/^(daytona|gnm\/app)\//, ""))
    }
    console.log("Installing GNM and loading expression and portrait models")
    const res = await machine.process.executeCommand("bash prepare.sh > /tmp/prepare.log 2>&1", directory, {}, 480)
    if(res.exitCode !== 0) throw Error("Model check failed")
    console.log("Saving " + snapshot)
    await machine.createSnapshot(snapshot, 600)
    const result = await client.snapshot.get(snapshot)
    if(result.state !== "active") throw Error("Snapshot unavailable")
    console.log("Snapshot active",result.sandboxClass,result.cpu,result.mem,result.disk)
  } finally {
    await machine.delete(90, true)
  }
}
build(new Daytona()).catch(error => {
  console.error("Snapshot build did not complete",error.statusCode || error.name)
  process.exitCode = 1
})
