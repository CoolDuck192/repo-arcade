import {randomBytes} from "node:crypto"
import {fileURLToPath} from "node:url"
import {Image} from "@daytonaio/sdk"
import {uploadRelease} from "./release.mjs"

export const releases={
  "libredesk": {
    "name": "libredesk",
    "url": "https://github.com/abhinavxd/libredesk/releases/download/v2.10.0/libredesk_2.10.0_linux_amd64.tar.gz",
    "bytes": 17717572,
    "sha256": "aa4a4416ac55d780b44d72c3a845a508cea79fa3c4a3b67ffbc663a30b4f4e2a"
  },
  "serverbox": {
    "name": "serverbox",
    "url": "https://github.com/lollipopkit/ServerBox/releases/download/monitor-v0.5.1/server-box-monitor_v0.5.1_linux_amd64.tar.gz",
    "bytes": 42423216,
    "sha256": "47a8a703cb2b4151b66c1b6744a032b46808043de5521e94750221ca6a0301ed"
  }
}

const web=(port,command,options={})=>({
  extra:true,native:true,port,command,check:"/",...options
})
export const extras={
  libredesk:web(9000,"bash /tmp/libredesk.sh",{dockerfile:"libredesk"}),
  serverbox:web(3770,"bash /tmp/serverbox.sh",{snapshot:"daytona-small"}),
  dozzle:web(8080,"bash /tmp/dozzle.sh",{dockerfile:"dozzle"}),
  kin:web(8080,"cd /tmp && node kin.mjs",{snapshot:"daytona-small"}),
  "live2d-forge":web(8080,"cd /tmp && tar -xzf forge.tar.gz && node forge.mjs",{snapshot:"daytona-small",path:"/stage/?lang=en",check:"/stage/manifest.json"})
}
const local=name=>fileURLToPath(new URL("../deploy/"+name,import.meta.url))

export function containerRequest(def){
  return {
    image:Image.fromDockerfile(local("extra/"+def.dockerfile+".Dockerfile"),{strictContext:true}),
    resources:{cpu:1,memory:2,disk:5}
  }
}

export async function prepareExtra(s){
  const {project,machine,abort}=s
  const env={}
  const files={
    libredesk:["extra/libredesk.sh"],
    serverbox:["extra/serverbox.sh","extra/monitor.mjs"],
    dozzle:["extra/dozzle.sh","extra/logs.mjs"],
    kin:["kin/kin.mjs","kin/index.html","kin/ui.js","kin/style.css"],
    "live2d-forge":["forge/forge.tar.gz","forge/forge.mjs"]
  }[project]
  if(Object.hasOwn(releases,project)){
    await uploadRelease(machine,abort.signal,releases[project],"/tmp/release.tar.gz")
    env.TRIAL_PASSWORD="Aa4!"+randomBytes(12).toString("hex")
    s.login={password:env.TRIAL_PASSWORD}
    if(project==="libredesk"){
      s.login.user="System"
      env.DB_SECRET=randomBytes(20).toString("hex")
      env.APP_KEY=randomBytes(16).toString("hex")
    }
  }
  abort.signal.throwIfAborted()
  await machine.fs.uploadFiles(files.map(name=>({
    source:local(name),destination:"/tmp/"+name.split("/").at(-1)
  })),120)
  return env
}
