// Operator-only build. Requires write access to the US Daytona snapshot library.
import {Daytona,Image} from "@daytonaio/sdk"
import {createHash,randomUUID} from "node:crypto"
import {fileURLToPath} from "node:url"
import {definition,isolation} from "./images.mjs"

const digest="247d8f8c8423c7103df3838660ca2e2405f9ed961391c5318286b25935cca038"
const source="https://codeberg.org/readeck/readeck/releases/download/0.23.6/readeck-0.23.6-linux-amd64"
const response=await fetch(source,{signal:AbortSignal.timeout(120000)})
if(!response.ok)throw Error("Readeck release unavailable")
const bytes=Buffer.from(await response.arrayBuffer())
if(createHash("sha256").update(bytes).digest("hex")!==digest)throw Error("Readeck checksum mismatch")
const client=new Daytona({requestTimeoutMs:300000})
const name="repo-arcade-readeck-build-"+randomUUID().slice(0,8)
const labels={app:"repo-arcade",role:"builder",project:"readeck"}
const image=Image.fromDockerfile(fileURLToPath(new URL("../deploy/catalog/containers/readeck.Dockerfile",import.meta.url)),{strictContext:true})
let vm
try{
  vm=await client.create({image,name,labels,networkBlockAll:true,public:false,resources:{cpu:1,memory:2,disk:10},
    target:"us",ttlMinutes:12,autoStopInterval:5,autoPauseInterval:0,ephemeral:true},{timeout:260})
  isolation(vm)
  await vm.fs.uploadFile(bytes,"/bin/readeck")
  const check=await vm.process.executeCommand("chmod 755 /bin/readeck && sha256sum /bin/readeck")
  if(!check.result.startsWith(digest))throw Error("Invalid upload")
  const snapshot=definition("readeck").namedImage
  await vm.createSnapshot(snapshot,260)
  console.log(snapshot,(await client.snapshot.get(snapshot)).state)
}finally{
  if(vm)await vm.delete(60,true)
  else for await(const attempt of client.list({labels,name})){
    if(attempt.name===name)await attempt.delete(60,true)
  }
}
