import {fileURLToPath} from "node:url"
import {providers} from "../deploy/web4/hosts.mjs"

export const web4={
  snapshot:"daytona-small",port:8080,native:true,check:"/robots.txt",
  command:"cd /tmp/arcade-web4 && node server.mjs",
  domainAllowList:providers.join(",")
}

const files=["adapter.mjs","server.mjs","hosts.mjs","package.json",
  "upstream/LICENSE","upstream/NOTICE","upstream/apps/site/index.html","upstream/apps/site/robots.txt",
  "upstream/server/lib.js","upstream/functions/_middleware.js",
  ...["session","search","posts","read","summary","wayback","open"].map(name=>"upstream/functions/api/"+name+".js")]

export async function uploadWeb4(machine){
  const root="/tmp/arcade-web4/"
  const result=await machine.process.executeCommand("mkdir -p "+root+"upstream/apps/site "+root+"upstream/functions/api "+root+"upstream/server")
  if(result.exitCode!==0)throw Error("Web4 directory unavailable")
  await machine.fs.uploadFiles(files.map(path=>({
    source:fileURLToPath(new URL("../deploy/web4/"+path,import.meta.url)),destination:root+path
  })),60)
}
