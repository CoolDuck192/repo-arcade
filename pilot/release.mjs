import {createHash} from "node:crypto"
import {createWriteStream} from "node:fs"
import {mkdtemp,rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pipeline} from "node:stream/promises"

// Only the launcher contacts GitHub. Stream the portable release to a private
// scratch file and verify it before uploading anything to the offline guest.
export async function uploadRelease(machine,signal,release,destination) {
  const dir=await mkdtemp(join(tmpdir(),"arcade-"))
  const file=join(dir,"download")
  try {
    const response=await fetch(release.url,{signal:AbortSignal.any([signal,AbortSignal.timeout(90_000)])})
    if(!response.ok || !response.body) throw Error(release.name+" download failed")
    const hash=createHash("sha256")
    let size=0
    await pipeline(response.body,async function* (stream) {
      for await(const chunk of stream){
        size+=chunk.length
        if(size>release.bytes)throw Error("Unexpected release size")
        hash.update(chunk)
        yield chunk
      }
    },createWriteStream(file,{mode:0o600,flags:"wx"}),{signal})
    if(size!==release.bytes || hash.digest("hex")!==release.sha256)throw Error("Invalid "+release.name+" release")
    signal.throwIfAborted()
    await machine.fs.uploadFile(file,destination,120)
  }finally{
    await rm(dir,{recursive:true,force:true})
  }
}
