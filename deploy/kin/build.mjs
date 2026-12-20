import {build} from "esbuild"
import {resolve} from "node:path"
import {execFileSync} from "node:child_process"
import {readFileSync} from "node:fs"

const root=resolve(process.argv[2]||"upstream")
const revision="0d3970fe360132700c7259348124d61093a877bd"
if(execFileSync("git",["-C",root,"rev-parse","HEAD"],{encoding:"utf8"}).trim()!==revision)throw Error("Unexpected Kin revision")
execFileSync("git",["-C",root,"diff","--exit-code","HEAD","--","convex","src/components/people/graphLayout.ts"])
await build({
  entryPoints:["server.mjs"],outfile:"kin.mjs",bundle:true,minify:true,platform:"node",target:"node22",format:"esm",
  nodePaths:[resolve("node_modules")],alias:{kin:root},legalComments:"eof",tsconfigRaw:{compilerOptions:{}},
  banner:{js:"// Kin "+revision+" • see LICENSE and build.mjs\nimport {createRequire} from \"node:module\";const require=createRequire(import.meta.url);"},
  plugins:[{name:"offline",setup(b){
    b.onLoad({filter:/convex\/seed\.ts$/},({path})=>{
      // The two card suggestion jobs require external providers.
      const source=readFileSync(path,"utf8")
      const contents=source.replace(/^\s*await ctx\.scheduler\.runAfter\(0, api\.cards\.backfill, .*$/gm,"")
      if(contents.includes("ctx.scheduler")||contents===source)throw Error("Check seed jobs")
      return {contents,loader:"ts"}
    })
    b.onLoad({filter:/convex\/assistant\.ts$/},()=>({contents:"export function claude(){ throw Error(\"AI disabled\") }"}))
  }}]
})
