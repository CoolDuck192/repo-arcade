// Run manually with a separate snapshot build key. No build credentials reach the launcher.
import {Daytona,Image} from "@daytonaio/sdk"
import {fileURLToPath} from "node:url"
import {projects,region} from "./config.mjs"
const id=process.argv[2]
if(!["voicestudio","immich","twenty"].includes(id)) throw Error("Choose voicestudio, immich or twenty")
const image=id==="voicestudio"
  ? "ghcr.io/debpalash/voicestudio@sha256:5406f2acb18e78553b3339f08568965a24ed663c992e13d298f8b8623237a9c3"
  : Image.fromDockerfile(fileURLToPath(new URL("../deploy/daytona/"+id+"/Dockerfile",import.meta.url)),{strictContext:true})
try {
  const result=await new Daytona().snapshot.create({
    name:projects[id].snapshot,image,entrypoint:["sleep","infinity"],regionId:region,
    resources:{cpu:2,memory:4,disk:10}
  },{timeout:1100})
  console.log(id,result.state)
}catch(error){
  console.error("Snapshot unavailable",error.statusCode||error.name)
  process.exitCode=1
}
