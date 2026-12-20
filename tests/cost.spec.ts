import { test, expect } from "@playwright/test"
import { pathToFileURL } from "node:url"
import { resolve } from "node:path"

test("estimates use billed minutes and apply credits to Render only",async({page})=>{
  await page.goto(pathToFileURL(resolve("docs/costs.html")).href)
  await expect(page.locator("#fixed")).toHaveText("$574.25")
  await expect(page.locator("#variable")).toHaveText("$117.30")
  await page.locator("#credits").fill("600")
  await expect(page.locator("#fixed")).toHaveText("$0.00")
  await expect(page.locator("#variable")).toHaveText("$110.30")
  await page.locator("#minutes").fill("30")
  await expect(page.locator("#variable")).toHaveText("$220.59")
  await page.getByText("Reset assumptions").click()
  await expect(page.locator("#variable")).toHaveText("$117.30")
})
