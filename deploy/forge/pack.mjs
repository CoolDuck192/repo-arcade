import {execFileSync} from "node:child_process"
import {createHash} from "node:crypto"
import {mkdtempSync,readFileSync,writeFileSync,renameSync,rmSync} from "node:fs"
import {join,resolve} from "node:path"
import {tmpdir} from "node:os"

const source=resolve(process.argv[2]||"upstream")
const revision="883716b7521181cef51e134b46c9504890f5d580"
const assets={
  "oc_celeste.k2d":"c2c703bfe75921e62d4762e3a5faa97b0d4b239c70809894f29aa6c093e55471",
  "voice_oc_celeste_en.mp3":"b46bcb68eb650d08da50c45b9ab3d2a3be5101e5b5694ab66b684d73235f0920",
  "voice_oc_celeste.mp3":"bb7b5c4e9d639a72d0661950c44e4dde1964d33819eb9f79bb6904605269c7f2"
}
const tmp=mkdtempSync(join(tmpdir(),"forge-"))
try{
  const archive=execFileSync("git",["-C",source,"archive",revision,"pages_dist","stage","LICENSE"],{maxBuffer:32<<20})
  execFileSync("tar",["-xf","-","-C",tmp],{input:archive})
  const base=join(tmp,"pages_dist")
  renameSync(join(tmp,"stage"),join(base,"stage"))
  renameSync(join(tmp,"LICENSE"),join(base,"LICENSE"))
  for(const [name,digest] of Object.entries(assets)){
    const data=process.argv[3]?readFileSync(join(process.argv[3],name)):
      Buffer.from(await (await fetch("https://live2d-forge.pages.dev/stage/"+name)).arrayBuffer())
    if(createHash("sha256").update(data).digest("hex")!==digest)throw Error("Unrecognized file "+name)
    writeFileSync(join(base,"stage",name),data)
  }
  execFileSync("tar",["--sort=name","--mtime=@0","--owner=0","--group=0","--numeric-owner","-czf","forge.tar.gz","-C",tmp,"pages_dist"])
}finally{rmSync(tmp,{recursive:true,force:true})}
