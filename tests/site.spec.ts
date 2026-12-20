import {test, expect} from "@playwright/test"
import projects from "../src/data/projects.json" with {type: "json"}
import {matchProjects} from "../src/lib/catalog"

test("browse, narrow, save and restore projects",async({page})=>{
  const errors:string[] = []
  page.on("pageerror",err=>errors.push(err.message))
  await page.goto("/")
  await page.waitForSelector("astro-island:not([ssr])")
  await expect(page.getByRole("article")).toHaveCount(projects.length)
  await page.getByLabel("Category").selectOption({label:"Audio"})
  await expect(page.getByRole("article")).toHaveCount(projects.filter(p=>p.category==="Audio").length)
  await page.getByRole("button",{name:"Save VoiceStudio",exact:true}).click()
  await page.reload()
  await page.waitForSelector("astro-island:not([ssr])")
  await page.getByRole("button",{name:/Saved/}).click()
  await expect(page.getByRole("article")).toHaveCount(1)
  await page.getByRole("button",{name:"List view"}).click()
  await expect(page.locator(".rows")).toBeVisible()
  await page.getByRole("button",{name:"Unsave VoiceStudio"}).click()
  await expect(page.getByText("No saved projects")).toBeVisible()
  await page.getByText("Explore all").click()
  await page.getByRole("button",{name:"Random"}).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.keyboard.press("Escape")
  expect(errors).toEqual([])
})
test("command line, details, shortcuts and themes",async({page})=>{
  await page.goto("/")
  await page.waitForSelector("astro-island:not([ssr])")
  const input=page.getByRole("textbox")
  await page.keyboard.press("/")
  await expect(input).toBeFocused()
  await input.fill("run immich")
  await input.press("Enter")
  await expect(page.getByRole("dialog")).toContainText("immich-app/immich")
  await page.keyboard.press("Escape")
  await input.fill("theme amber")
  await input.press("Enter")
  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("data-theme","Amber")
  await page.waitForSelector("astro-island:not([ssr])")
  await page.keyboard.press("?")
  await expect(page.getByRole("dialog")).toContainText("run <name>")
  await page.keyboard.press("Escape")
  await input.fill("search TypeScript")
  await input.press("Enter")
  await expect(page.getByRole("article")).toHaveCount(matchProjects(projects,"TypeScript").length)
  await input.fill("nonsense")
  await expect(page.getByText("No matching projects")).toBeVisible()
})
test("sky animates with a saved pause control and respects reduced motion",async({page})=>{
  await page.emulateMedia({reducedMotion:"no-preference"})
  await page.goto("/")
  await page.waitForSelector("astro-island:not([ssr])")
  const scene=page.locator(".scene")
  await expect(page.locator(".terminal-mark")).toBeVisible()
  await expect(scene.locator(".sky")).toBeVisible()
  await expect.poll(()=>scene.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==="running").length)).toBeGreaterThan(5)
  await page.locator("summary").click()
  await page.getByText("Pause scene").click()
  await page.reload()
  await page.waitForSelector("astro-island:not([ssr])")
  expect(await scene.evaluate(el=>el.getAnimations({subtree:true}).every(a=>a.playState==="paused"))).toBe(true)
  await page.locator("summary").click()
  await page.getByText("Resume scene").click()
  await page.emulateMedia({reducedMotion:"reduce"})
  await expect.poll(()=>scene.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0)
  await expect(page.getByText("Pause scene")).toBeHidden()
})
test("details only enable Run when the pilot is configured and never start a session",async({page})=>{
  let available=false
  let starts=0
  await page.route("https://repo-arcade-play.onrender.com/**",route=>{
    if(route.request().method()!=="GET") starts++
    return route.fulfill({headers:{"Access-Control-Allow-Origin":"*"},json:{configured:available,invite:true}})
  })
  await page.goto("/")
  await page.waitForSelector("astro-island:not([ssr])")
  const dialog=page.getByRole("dialog")
  const open=page.getByRole("button",{name:"About GNM Head"})
  await open.click()
  await expect(dialog).toContainText("Activation pending")
  await expect(dialog.getByRole("link",{name:/Run GNM/})).toHaveCount(0)
  await page.keyboard.press("Escape")
  available=true
  await open.click()
  await expect(dialog).toContainText("Invite required")
  await expect(dialog.getByRole("link",{name:/Run GNM/})).toHaveAttribute("href","https://repo-arcade-play.onrender.com/try/gnm")
  expect(starts).toBe(0)
})
test("project details link to each repository and the exact source build",async({page})=>{
  await page.goto("/")
  await page.waitForSelector("astro-island:not([ssr])")
  for(const project of projects) {
    await page.getByRole("button",{name:"About "+project.name,exact:true}).click()
    const dialog=page.getByRole("dialog")
    const repo=dialog.getByRole("link",{name:"Open "+project.repository+" on GitHub in a new tab"})
    const base="https://github.com/"+project.repository
    await expect(repo).toBeVisible()
    await expect(repo).toHaveAttribute("href",base)
    await expect(repo).toHaveAttribute("target","_blank")
    await expect(repo).toHaveAttribute("rel","noopener noreferrer")
    await expect(dialog.getByRole("link",{name:/source on GitHub/})).toHaveAttribute("href",base+"/tree/"+project.revision)
    await page.keyboard.press("Escape")
  }
})
for(const width of [320,390,768,1024,1440]){
  test("layout at "+width,async({page})=>{
    await page.setViewportSize({width,height:850})
    await page.goto("/")
    await page.waitForSelector("astro-island:not([ssr])")
    await page.evaluate(()=>document.fonts.ready)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    expect(await page.locator("article img").evaluateAll(els=>els.every(e=>(e as HTMLImageElement).naturalWidth>0))).toBe(true)
    if(process.env.CAPTURE==="yes" && (width===1440 || width===390)) {
      await page.screenshot({path:"/tmp/arcade-"+width+".png",fullPage:true})
    }
    await page.getByRole("button",{name:"About GNM Head"}).click()
    await expect(page.getByRole("dialog")).toContainText("Google".toLowerCase())
    await expect(page.getByRole("dialog").getByRole("link",{name:/Open google\/GNM/})).toBeVisible()
    if(process.env.ARCADE_TEST_URL && width===1440) {
      await expect(page.getByRole("dialog").getByRole("status")).toHaveText(/Activation pending|Invite required/,{timeout:65000})
    }
    expect(await page.getByRole("dialog").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
    if(process.env.CAPTURE==="yes" && width===390) await page.screenshot({path:"/tmp/arcade-details.png"})
  })
}
