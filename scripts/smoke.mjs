// Test local apps with a fresh, isolated browser per app. Never log session credentials.
import { chromium } from "@playwright/test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"

const code = readFileSync(".env.local","utf8").match(/^ARCADE_ACCESS=(.+)$/m)[1]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || "chrome",args:["--enable-unsafe-swiftshader"]})
try {
  for(const [i,name] of ["immich","twenty","voice","gnm"].entries()) {
    const page=await browser.newPage({viewport:{width:1100,height:740}})
    const url="http://localhost:"+(14321+i)
    assert.equal((await page.request.get(url+"/_arcade/health")).status(),200)
    assert.equal((await page.goto(url)).status(),401)
    await page.fill("[name=code]",code)
    await page.getByText("Continue").click()
    await page.waitForSelector("[name=code]",{state:"detached",timeout:12000})
    if(name==="voice"){
      const key=readFileSync(".env.local","utf8").match(/^OMNIVOICE_API_KEY=(.+)$/m)[1]
      await page.locator("input[type=password]").first().fill(key)
      await page.getByRole("button",{name:"Connect",exact:true}).click()
      await page.getByText("Remote backend",{exact:true}).waitFor({state:"hidden",timeout:12000})
      await page.waitForFunction(()=>document.body.innerText.trim().length>40 && !document.body.innerText.includes("Remote backend"),null,{timeout:30000})
    }
    if(name==="gnm"){
      await page.locator("#status").filter({hasText:"vertices"}).waitFor({timeout:90000})
      await page.locator("#emotion").selectOption("HAPPY")
      await page.locator("#generate").click()
      await page.locator("#status").filter({hasText:"vertices"}).waitFor()
    }
    await page.waitForTimeout(4000)
    const body=(await page.locator("body").innerText()).replace(/\s+/g," ").trim()
    console.log(name,await page.title(),body.slice(0,90))
    if(process.env.CAPTURE==="yes") await page.screenshot({path:"/tmp/arcade-"+name+"-test.png"})
    if(body.length<20 || body.includes("Internal Server Error")) process.exitCode=1
    await page.close()
  }
} finally { await browser.close() }
