import {test, expect, type Page} from "@playwright/test"
import {createServer} from "node:net"
import {createApp} from "../pilot/app.mjs"

// The real launcher and its real page, with a stand-in for the machine provider.
// Nothing here contacts Daytona or the deployed launcher.
const preview = "https://preview.arcade.test/"

async function freePort() {
  const probe = createServer()
  await new Promise<void>(resolve => probe.listen(0, "127.0.0.1", resolve))
  const {port} = probe.address() as {port: number}
  await new Promise(resolve => probe.close(resolve))
  return port
}

async function launcher(limits?: Record<string, number>) {
  const stats = {created: 0, deleted: 0, ttl: [] as number[]}
  const client = {
    async *list() {},
    async create(details: {ttlMinutes: number}) {
      stats.created++
      return {
        autoDeleteInterval: 0, networkBlockAll: true, public: false,
        autoDestroyAt: new Date(Date.now() + details.ttlMinutes * 60_000).toISOString(),
        process: {executeCommand: async () => ({exitCode: 0})},
        getSignedPreviewUrl: async () => ({url: preview, token: "temporary"}),
        expireSignedPreviewUrl: async () => {},
        refreshActivity: async () => {},
        setTtl: async (minutes: number) => { stats.ttl.push(minutes) },
        delete: async () => { stats.deleted++ },
      }
    },
  }
  const port = await freePort()
  const origin = "http://127.0.0.1:" + port
  const {app, sessions} = createApp(client, {origin, local: true, limits, enabled: ["twenty"]})
  const server = app.listen(port, "127.0.0.1")
  const clock = setInterval(() => sessions.tick(), 200)
  return {origin, sessions, stats, close() { clearInterval(clock); server.close() }}
}

async function begin(page: Page, origin: string) {
  await page.context().route(preview + "**", route =>
    route.fulfill({contentType: "text/html", body: "<!doctype html><title>Sample app</title><h1>Sample app</h1>"}))
  await page.goto(origin + "/try/twenty")
  await page.getByRole("button", {name: /Start session/}).click()
  await expect(page.getByRole("button", {name: /Open Twenty/})).toBeVisible()
}

async function openApp(page: Page) {
  const [app] = await Promise.all([
    page.context().waitForEvent("page"),
    page.getByRole("button", {name: /Open Twenty/}).click(),
  ])
  await expect(app.getByRole("heading", {name: "Sample app"})).toBeVisible()
  return app
}

test("a visitor starts a trial without a code and gets ten minutes from the moment it is ready", async ({page}) => {
  const run = await launcher()
  try {
    await page.goto(run.origin + "/try/twenty")
    await expect(page.locator("#terms")).toContainText("no account needed")
    await expect(page.locator("#terms")).toContainText("10 minutes are up")
    await expect(page.locator("#launch input")).toHaveCount(0)
    await expect(page.locator("#invite")).toHaveCount(0)
    await expect(page.getByText(/invite/i)).toHaveCount(0)
    await page.getByRole("button", {name: /Start session/}).click()
    await expect(page.getByRole("button", {name: /Open Twenty/})).toBeVisible()
    await expect(page.locator("#timer")).toHaveText(/^(10:00|9:5\d)$/)
    expect(run.stats.created).toBe(1)
    await expect.poll(() => run.stats.ttl).toEqual([11])
    await page.getByRole("button", {name: "End session"}).click()
    await expect(page.locator("#status")).toContainText("Session closed")
    await expect.poll(() => run.stats.deleted).toBe(1)
    expect(run.sessions.active).toBe(null)
  } finally { run.close() }
})

test("closing the app tab deletes the machine, also for a second session in the same tab", async ({page}) => {
  const run = await launcher()
  try {
    for (const round of [1, 2]) {
      if (round === 1) await begin(page, run.origin)
      else {
        await page.getByRole("button", {name: /Start session/}).click()
        await expect(page.getByRole("button", {name: /Open Twenty/})).toBeVisible()
      }
      // The countdown must run in every session: it is also what notices the closed app tab.
      await expect(page.locator("#timer")).toHaveText(/^(10:00|9:5\d)$/)
      const app = await openApp(page)
      await expect(page.locator("#app-status")).toContainText("open in a separate tab")
      expect(run.stats.deleted).toBe(round - 1)
      await app.close()
      await expect(page.locator("#status")).toContainText("App tab closed")
      await expect.poll(() => run.stats.deleted).toBe(round)
      await expect.poll(() => run.sessions.active).toBe(null)
      await expect(page.locator("#timer")).toHaveText("")
    }
    expect(run.stats.created).toBe(2)
  } finally { run.close() }
})

test("closing the launcher tab deletes the machine while the app tab is still open", async ({page}) => {
  const run = await launcher()
  try {
    await begin(page, run.origin)
    await openApp(page)
    await page.close()
    // Idle cleanup takes three minutes, so only the page's own goodbye can be this quick.
    await expect.poll(() => run.stats.deleted, {timeout: 5000}).toBe(1)
    await expect.poll(() => run.sessions.active).toBe(null)
  } finally { run.close() }
})

test("leaving the launcher page for another address deletes the machine", async ({page}) => {
  const run = await launcher()
  try {
    await begin(page, run.origin)
    await page.goto("about:blank")
    await expect.poll(() => run.stats.deleted, {timeout: 5000}).toBe(1)
    expect(run.sessions.active).toBe(null)
  } finally { run.close() }
})

test("when the time runs out the page says so and the machine is deleted", async ({page}) => {
  const run = await launcher({testMinutes: 0.1})
  try {
    await begin(page, run.origin)
    await openApp(page)
    await expect(page.locator("#timer")).toHaveText(/^0:0\d$/)
    await expect(page.locator("#status")).toContainText("Time is up", {timeout: 10_000})
    await expect.poll(() => run.stats.deleted).toBe(1)
    expect(run.sessions.active).toBe(null)
    await expect(page.getByRole("button", {name: /Start session/})).toBeEnabled()
  } finally { run.close() }
})

test("the launcher deletes the machine at the deadline even if the browser never says goodbye", async ({page}) => {
  const run = await launcher({testMinutes: 0.05})
  try {
    // The page can neither end the session nor be told it ended.
    await page.route("**/api/end", route => route.abort())
    await begin(page, run.origin)
    await expect.poll(() => run.stats.deleted, {timeout: 8000}).toBe(1)
    expect(run.sessions.active).toBe(null)
  } finally { run.close() }
})

test("a browser that stops answering loses its machine after the idle limit", async ({page}) => {
  const run = await launcher({idleMinutes: 0.05})
  try {
    await begin(page, run.origin)
    await page.route("**/api/**", route => route.abort())
    await expect.poll(() => run.stats.deleted, {timeout: 8000}).toBe(1)
    expect(run.sessions.active).toBe(null)
  } finally { run.close() }
})
