import {test, expect, type Page} from "@playwright/test"
import core from "../src/data/projects.json" with {type: "json"}
import {projects, categories} from "../src/lib/projects"
import {commands, forge, groupNames, isTrial, matchProjects, pageSize, source, themes, topScores, usage, type Project} from "../src/lib/catalog"

// Names, counts and orders below are read from the data, so the tests follow the catalog when it changes.
const launcher = "https://repo-arcade-play.onrender.com/**"
const trials = projects.filter(isTrial)
const listings = projects.filter(p => p.listing)
const scored = projects.filter(p => p.stars !== undefined)
const groups = groupNames(categories)
const shown = (list: unknown[]) => Math.min(pageSize, list.length)
const plural = (n: number) => n + (n === 1 ? " project" : " projects")
const inCategory = (name: string) => projects.filter(p => p.category === name)
const inGroup = (name: string) => projects.filter(p => p.group === name)
// Text that comes from the catalog data (names, summaries, notes). The wording test looks at what is left: the page's own words.
const dataText = [...new Set([
  ...projects.flatMap(p => [p.name, p.summary, p.tip, p.pending, p.origin, p.repository, p.version, p.language]),
  ...categories.flatMap(c => [c.name, c.group, c.summary]),
].filter((text): text is string => !!text).map(text => text.toLowerCase()))].sort((a, b) => b.length - a.length)
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
// Whole strings only, so a project called "Vite" cannot hide the word "invite".
const ownWords = (text: string) => dataText.reduce((rest, part) =>
  rest.replace(new RegExp("(?<![a-z0-9])" + escaped(part) + "(?![a-z0-9])", "g"), " "), text.toLowerCase())
// "invite", "invitation", "invited" and the word "pilot" on its own. Not "Copilot" or "autopilot" in a project's description.
const forbidden = /\binvit|\bpilot\b/i

// No test may reach the real launcher. Every request to it is answered here and counted.
let asked: {method: string, project: string}[] = []
let configured = true
test.beforeEach(async ({page}) => {
  asked = []
  configured = true
  await page.route(launcher, route => {
    const project = new URL(route.request().url()).searchParams.get("project") || ""
    asked.push({method: route.request().method(), project})
    return route.fulfill({headers: {"Access-Control-Allow-Origin": "*"}, json: {project, configured}})
  })
})

async function load(page: Page) {
  await page.goto("/")
  // Set by the page once its keyboard shortcuts are listening.
  await page.waitForSelector("html[data-arcade=ready]")
}
const field = (page: Page) => page.getByRole("combobox", {name: "Search projects or type a command"})
const options = (page: Page) => page.getByRole("listbox", {name: "Commands"}).getByRole("option")
const said = (page: Page) => page.locator(".said")
const cards = (page: Page) => page.getByRole("article")
const total = (page: Page) => page.locator(".toolbar h2 small")
const dialog = (page: Page) => page.getByRole("dialog")
const floor = (page: Page, name: string, list: unknown[]) =>
  page.getByRole("radiogroup", {name: "Floor"}).getByRole("radio", {name: name + ", " + plural(list.length), exact: true})
const chip = (page: Page, name: string, list: unknown[]) =>
  page.getByRole("radiogroup", {name: "Category"}).getByRole("radio", {name: name + ", " + plural(list.length), exact: true})
async function command(page: Page, text: string) {
  await field(page).fill(text)
  await field(page).press("Enter")
}
/** Show the category row for a project: with several floors it only appears once a floor is chosen. */
async function enterFloor(page: Page, project: Project) {
  if (groups.length > 1) await floor(page, project.group!, inGroup(project.group!)).click()
}

test("browse, narrow, save and restore projects", async ({page}) => {
  const errors: string[] = []
  page.on("pageerror", err => errors.push(err.message))
  const sample = projects[1]
  await load(page)
  await expect(cards(page)).toHaveCount(shown(projects))
  await expect(page.getByRole("heading", {name: /All projects/})).toContainText(String(projects.length))
  if (projects.length > pageSize) {
    await page.getByRole("button", {name: /Show .* more/}).click()
    await expect(cards(page)).toHaveCount(Math.min(2 * pageSize, projects.length))
  }
  await enterFloor(page, sample)
  await chip(page, sample.category, inCategory(sample.category)).click()
  await expect(cards(page)).toHaveCount(shown(inCategory(sample.category)))
  await page.getByRole("button", {name: "Save " + sample.name, exact: true}).click()
  await page.reload()
  await page.waitForSelector("html[data-arcade=ready]")
  await page.getByRole("button", {name: /Saved/}).click()
  await expect(cards(page)).toHaveCount(1)
  await page.getByRole("button", {name: "List view"}).click()
  await expect(page.locator(".rows")).toBeVisible()
  await page.getByRole("button", {name: "Unsave " + sample.name, exact: true}).click()
  await expect(page.getByText("No saved projects")).toBeVisible()
  await page.getByText("Explore all").click()
  await page.getByRole("button", {name: "Random"}).click()
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press("Escape")
  expect(errors).toEqual([])
  expect(asked.every(request => request.method === "GET")).toBe(true)
})

test("the slash key opens a palette that lists every command", async ({page}) => {
  await load(page)
  await expect(field(page)).toHaveAttribute("aria-expanded", "false")
  await page.keyboard.press("/")
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue("/")
  await expect(field(page)).toHaveAttribute("aria-expanded", "true")
  await expect(field(page)).toHaveAttribute("aria-controls", "command-list")
  await expect(options(page)).toHaveCount(commands.length)
  for (const [i, spec] of commands.entries()) {
    await expect(options(page).nth(i)).toContainText(usage(spec))
    await expect(options(page).nth(i)).toContainText(spec.summary)
  }
  // Opening it changes nothing in the catalog.
  await expect(total(page)).toHaveText(String(projects.length))
})

test("palette keyboard: arrows move, Tab completes, Enter runs, Escape closes then clears", async ({page}) => {
  await load(page)
  await page.keyboard.press("/")
  const active = async (index: number) => {
    await expect(field(page)).toHaveAttribute("aria-activedescendant", "command-option-" + index)
    await expect(options(page).nth(index)).toHaveAttribute("aria-selected", "true")
    await expect(page.locator("[role=option][aria-selected=true]")).toHaveCount(1)
  }
  await active(0)
  await page.keyboard.press("ArrowDown")
  await active(1)
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("ArrowUp")
  await active(commands.length - 1)
  await page.keyboard.press("ArrowDown")
  await active(0)

  // Typing filters. Tab completes a command that needs a value and shows the values.
  await page.keyboard.type("th")
  await expect(options(page)).toHaveCount(1)
  await expect(options(page)).toContainText("/theme")
  await page.keyboard.press("Tab")
  await expect(field(page)).toHaveValue("/theme ")
  await expect(field(page)).toBeFocused()
  await expect(options(page)).toHaveText(themes.map(theme => new RegExp("^" + theme)))
  await page.keyboard.press("ArrowDown")
  await active(1)
  await page.keyboard.press("Enter")
  await expect(page.locator("html")).toHaveAttribute("data-theme", themes[1])
  await expect(said(page)).toHaveText("Screen tint: " + themes[1] + ".")
  await expect(field(page)).toHaveAttribute("aria-expanded", "false")
  await expect(field(page)).toHaveValue("")
  await expect(field(page)).toBeFocused()

  // Enter on a command that needs a value completes it instead of failing.
  await page.keyboard.type("/cat")
  await page.keyboard.press("Enter")
  await expect(field(page)).toHaveValue("/category ")
  await expect(options(page)).toHaveCount(categories.length + 1)

  // Escape closes the list and keeps the text. A second Escape clears the field. Focus never leaves it.
  await page.keyboard.press("Escape")
  await expect(field(page)).toHaveAttribute("aria-expanded", "false")
  await expect(field(page)).toHaveValue("/category ")
  await expect(field(page)).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(field(page)).toHaveAttribute("aria-expanded", "true")
  await page.keyboard.press("Escape")
  await page.keyboard.press("Escape")
  await expect(field(page)).toHaveValue("")
  await expect(field(page)).toBeFocused()
})

test("palette values: projects with trials first, tints, categories and floors", async ({page}) => {
  await load(page)
  await field(page).fill("/run ")
  await expect(options(page).first()).toContainText(trials[0].name)
  await expect(options(page).first()).toContainText("Free trial")
  const offered = await options(page).allTextContents()
  const firstOther = offered.findIndex(text => !text.includes("Free trial"))
  expect(firstOther === -1 || offered.slice(firstOther).every(text => !text.includes("Free trial"))).toBe(true)
  await field(page).fill("/open " + trials[0].id)
  await expect(options(page).first()).toContainText(trials[0].name)
  await field(page).fill("/theme ")
  await expect(options(page)).toHaveCount(themes.length)
  await field(page).fill("/category ")
  await expect(options(page)).toHaveCount(categories.length + 1)
  await expect(options(page).nth(1)).toContainText(categories[0].name)
  await expect(options(page).nth(1)).toContainText(plural(inCategory(categories[0].name).length))
  await field(page).fill("/group ")
  await expect(options(page)).toHaveCount(groups.length + 1)
  await expect(options(page).nth(1)).toContainText(groups[0])
  await field(page).fill("/search " + core[0].language)
  await expect(options(page)).toHaveCount(1)
  await expect(options(page)).toContainText(matchProjects(projects, core[0].language).length + " matching")
})

test("palette with mouse and touch: the slash button opens it and a click runs a command", async ({page}) => {
  await page.setViewportSize({width: 390, height: 844})
  await load(page)
  const button = page.getByRole("button", {name: "Show commands"})
  await button.click()
  await expect(field(page)).toHaveValue("/")
  await expect(field(page)).toBeFocused()
  await expect(options(page)).toHaveCount(commands.length)
  await expect(button).toHaveAttribute("aria-expanded", "true")
  await options(page).filter({hasText: "/trials"}).click()
  await expect(page.getByRole("button", {name: /Trials only/})).toHaveAttribute("aria-pressed", "true")
  await expect(total(page)).toHaveText(String(trials.length))
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveAttribute("aria-expanded", "false")
  // A command that needs a value: the click completes it, a second click picks the value.
  await button.click()
  await options(page).filter({hasText: "/theme"}).click()
  await expect(field(page)).toHaveValue("/theme ")
  await options(page).filter({hasText: themes[2]}).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", themes[2])
  await expect(field(page)).toBeFocused()
  // The button closes an open list without losing the text.
  await field(page).fill("/to")
  await button.click()
  await expect(field(page)).toHaveAttribute("aria-expanded", "false")
  await expect(field(page)).toHaveValue("/to")
})

test("an unknown command says so, suggests the nearest ones and never searches", async ({page}) => {
  await load(page)
  await field(page).fill("/foo")
  await expect(page.locator(".palette .note")).toContainText("Unknown command /foo")
  await field(page).press("Enter")
  await expect(said(page)).toContainText("Unknown command /foo")
  await expect(said(page)).toContainText("/help")
  await expect(page.getByRole("heading", {name: /All projects/})).toBeVisible()
  await expect(total(page)).toHaveText(String(projects.length))
  await expect(cards(page)).toHaveCount(shown(projects))
  await expect(field(page)).toHaveValue("/foo")
  await expect(field(page)).toBeFocused()

  await field(page).fill("/trails")
  await expect(options(page)).toHaveCount(1)
  await expect(options(page)).toContainText("/trials")
  await expect(field(page)).not.toHaveAttribute("aria-activedescendant", /./)
  await field(page).press("Enter")
  await expect(said(page)).toHaveText("Unknown command /trails. Try /trials.")
  await expect(page.getByRole("button", {name: /Trials only/})).toHaveAttribute("aria-pressed", "false")
  await expect(total(page)).toHaveText(String(projects.length))
  // The suggestion can be taken with the keyboard.
  await field(page).press("ArrowDown")
  await field(page).press("Enter")
  await expect(page.getByRole("button", {name: /Trials only/})).toHaveAttribute("aria-pressed", "true")

  await command(page, "/explore")
  await command(page, "/serach " + core[0].language)
  await expect(said(page)).toContainText("Unknown command /serach")
  await expect(said(page)).toContainText("/search")
  await expect(page.getByRole("heading", {name: /Search results/})).toHaveCount(0)
  await expect(total(page)).toHaveText(String(projects.length))
})

test("commands: /run, /open and /random open a project and hand focus back", async ({page}) => {
  await load(page)
  const first = trials[0]
  const unique = (p: Project) => projects.filter(q => q.name.toLowerCase() === p.name.toLowerCase() || q.id === p.name.toLowerCase()).length === 1
  const second = trials.slice(1).find(unique) ?? first
  await command(page, "/run " + first.id)
  await expect(dialog(page)).toContainText(first.repository)
  await expect(dialog(page).getByRole("heading")).toHaveText(first.name)
  await page.keyboard.press("Escape")
  await expect(said(page)).toHaveText("Opened " + first.name + ".")
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue("")
  await command(page, "/open " + (unique(second) ? second.name : second.id))
  await expect(dialog(page).getByRole("heading")).toHaveText(second.name)
  await page.keyboard.press("Escape")
  await command(page, "/run")
  await expect(field(page)).toHaveValue("/run ")
  await expect(options(page).first()).toContainText(trials[0].name)
  await command(page, "/run no-such-project-anywhere")
  await expect(said(page)).toContainText("No single project matches")
  await expect(dialog(page)).toHaveCount(0)
  await command(page, "/random")
  await expect(dialog(page)).toBeVisible()
  const picked = await dialog(page).getByRole("heading").textContent()
  expect(trials.map(p => p.name)).toContain(picked)
  await page.keyboard.press("Escape")
  await expect(said(page)).toHaveText("Picked " + picked + " at random.")
  expect(asked.every(request => request.method === "GET")).toBe(true)
})

test("commands: /search, /find, /category and /group narrow the catalog", async ({page}) => {
  await load(page)
  const term = core[0].language
  const found = matchProjects(projects, term)
  await command(page, "/search " + term)
  await expect(page.getByRole("heading", {name: /Search results/})).toBeVisible()
  await expect(total(page)).toHaveText(String(found.length))
  await expect(field(page)).toHaveValue(term.toLowerCase())
  await expect(said(page)).toHaveText(plural(found.length) + " for “" + term.toLowerCase() + "”.")
  await command(page, "/find " + core[0].repository)
  await expect(total(page)).toHaveText(String(matchProjects(projects, core[0].repository).length))
  // Without a value the command is completed and the palette asks for the text; Enter again says so in the status line.
  await command(page, "/search")
  await expect(field(page)).toHaveValue("/search ")
  await expect(page.locator(".palette .note")).toContainText("Type what to look for")
  await field(page).press("Enter")
  await expect(said(page)).toContainText("Type what to look for")
  await expect(field(page)).toBeFocused()
  await command(page, "/explore")

  const category = categories[categories.length - 1]
  await command(page, "/category " + category.name)
  await expect(total(page)).toHaveText(String(inCategory(category.name).length))
  await expect(said(page)).toHaveText("Category: " + category.name + " · " + plural(inCategory(category.name).length) + ".")
  await expect(chip(page, category.name, inCategory(category.name))).toHaveAttribute("aria-checked", "true")
  if (groups.length > 1) await expect(floor(page, category.group, inGroup(category.group))).toHaveAttribute("aria-checked", "true")
  await command(page, "/category all")
  await expect(said(page)).toHaveText("Showing every category.")
  await expect(total(page)).toHaveText(String(inGroup(category.group).length))
  await command(page, "/category no-such-category")
  await expect(said(page)).toContainText("No single category matches")

  const group = groups[groups.length - 1]
  await command(page, "/group " + group)
  await expect(total(page)).toHaveText(String(inGroup(group).length))
  await expect(said(page)).toHaveText("Floor: " + group + " · " + plural(inGroup(group).length) + ".")
  await command(page, "/floor all")
  await expect(said(page)).toHaveText("Showing every floor.")
  await expect(total(page)).toHaveText(String(projects.length))
  await command(page, "/floor " + groups[0])
  await expect(total(page)).toHaveText(String(inGroup(groups[0]).length))
  await command(page, "/group no-such-floor")
  await expect(said(page)).toContainText("No single floor matches")
})

test("commands: /trials, /top, /list, /grid, /saved, /explore, /ls and /clear change the view", async ({page}) => {
  await load(page)
  const toggle = page.getByRole("button", {name: /Trials only/})
  await command(page, "/trials")
  await expect(toggle).toHaveAttribute("aria-pressed", "true")
  await expect(total(page)).toHaveText(String(trials.length))
  await expect(said(page)).toContainText("Trials only: " + plural(trials.length))
  await command(page, "/trials")
  await expect(toggle).toHaveAttribute("aria-pressed", "false")
  await expect(said(page)).toContainText("Trials only is off")

  await command(page, "/top")
  if (scored.length) {
    await expect(page.getByRole("radio", {name: "Top scores"})).toHaveAttribute("aria-checked", "true")
    await expect(cards(page).first().getByRole("heading")).toHaveText(topScores(projects)[0].name)
    await expect(said(page)).toContainText("Top scores")
    await command(page, "/top")
    await expect(page.getByRole("radio", {name: "Default"})).toHaveAttribute("aria-checked", "true")
    await expect(said(page)).toHaveText("Back to the default order.")
  } else await expect(said(page)).toHaveText("No scores are recorded yet.")
  await expect(cards(page).first().getByRole("heading")).toHaveText(projects[0].name)

  await command(page, "/list")
  await expect(page.locator(".cards.rows")).toBeVisible()
  await expect(page.getByRole("button", {name: "List view"})).toHaveAttribute("aria-pressed", "true")
  await expect(said(page)).toContainText("List view")
  await command(page, "/grid")
  await expect(page.locator(".cards.rows")).toHaveCount(0)
  await expect(said(page)).toContainText("Grid view")

  await command(page, "/saved")
  await expect(page.getByRole("heading", {name: /Saved projects/})).toBeVisible()
  await expect(said(page)).toContainText("Nothing saved yet")
  for (const reset of ["/explore", "/ls", "/clear"]) {
    await command(page, "/trials")
    await command(page, "/category " + categories[0].name)
    await command(page, reset)
    await expect(said(page)).toHaveText("Filters cleared. Showing all " + plural(projects.length) + ".")
    await expect(toggle).toHaveAttribute("aria-pressed", "false")
    await expect(total(page)).toHaveText(String(projects.length))
    await expect(page.getByRole("heading", {name: /All projects/})).toBeVisible()
  }
  await page.getByRole("button", {name: "Save " + projects[0].name, exact: true}).click()
  await command(page, "/saved")
  await expect(said(page)).toHaveText("Showing your 1 saved project.")
  await expect(cards(page)).toHaveCount(1)
})

test("commands: /theme saves the tint and /help lists exactly the commands that exist", async ({page}) => {
  await load(page)
  for (const theme of [...themes].reverse()) {
    await command(page, "/theme " + theme.toLowerCase())
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
    await expect(said(page)).toHaveText("Screen tint: " + theme + ".")
  }
  await command(page, "/theme " + themes[1].slice(0, 2))
  await expect(page.locator("html")).toHaveAttribute("data-theme", themes[1])
  await command(page, "/theme plaid")
  await expect(said(page)).toContainText("Choose a screen tint")
  await page.reload()
  // The saved tint is applied by the inline script, before the page hydrates.
  await expect(page.locator("html")).toHaveAttribute("data-theme", themes[1])
  await page.waitForSelector("html[data-arcade=ready]")

  for (const word of ["/help", "/?"]) {
    await command(page, word)
    await expect(dialog(page).getByRole("heading", {name: "Commands"})).toBeVisible()
    await expect(dialog(page).locator("dt")).toHaveText(commands.map(usage))
    for (const spec of commands) for (const alias of spec.aliases) await expect(dialog(page)).toContainText("/" + alias)
    await page.keyboard.press("Escape")
    await expect(said(page)).toHaveText("Opened the command list.")
    await expect(field(page)).toBeFocused()
  }
})

test("text without a slash searches; only the older unmistakable commands still run", async ({page}) => {
  await load(page)
  const input = field(page)
  await input.fill(core[0].language)
  await expect(input).toHaveAttribute("aria-expanded", "false")
  await expect(total(page)).toHaveText(String(matchProjects(projects, core[0].language).length))
  await input.fill("nonsense-that-matches-nothing")
  await expect(page.getByText("No matching projects")).toBeVisible()
  // These words are commands only with a slash. Bare, they are searches.
  for (const word of ["top", "list", "grid", "trials", "category", "group"]) {
    await input.fill(word)
    await input.press("Enter")
    await expect(page.getByRole("heading", {name: /Search results/})).toBeVisible()
    await expect(total(page)).toHaveText(String(matchProjects(projects, word).length))
    await expect(input).toHaveValue(word)
  }
  await expect(page.locator(".cards.rows")).toHaveCount(0)
  await expect(page.getByRole("button", {name: /Trials only/})).toHaveAttribute("aria-pressed", "false")
  await input.fill("run " + trials[0].id)
  await input.press("Enter")
  await expect(dialog(page)).toContainText(trials[0].repository)
  await page.keyboard.press("Escape")
  await input.fill("theme " + themes[1].toLowerCase())
  await input.press("Enter")
  await expect(page.locator("html")).toHaveAttribute("data-theme", themes[1])
  await input.fill("help")
  await input.press("Enter")
  await expect(dialog(page)).toContainText("/run <project>")
  await page.keyboard.press("Escape")
  // "open source" names no project, so it is a search and not a failed command.
  await input.fill("open source")
  await input.press("Enter")
  await expect(dialog(page)).toHaveCount(0)
  await expect(total(page)).toHaveText(String(matchProjects(projects, "open source").length))
  // Shortcuts: ? opens help and Escape resets, outside the field.
  await input.fill("")
  await input.blur()
  await page.keyboard.press("?")
  await expect(dialog(page).getByRole("heading", {name: "Commands"})).toBeVisible()
})

test("floors and categories: counts, clicks and arrow keys", async ({page}) => {
  await load(page)
  const floors = page.getByRole("radiogroup", {name: "Floor"})
  const chips = page.getByRole("radiogroup", {name: "Category"})
  if (groups.length > 1) {
    await expect(floors.getByRole("radio")).toHaveCount(groups.length + 1)
    await expect(floors.getByRole("radio", {name: "All, " + plural(projects.length), exact: true})).toHaveAttribute("aria-checked", "true")
    for (const group of groups) await expect(floor(page, group, inGroup(group))).toBeVisible()
    // Categories belong to a floor: none are listed until one is chosen.
    await expect(chips).toHaveCount(0)
  } else await expect(floors).toHaveCount(0)

  for (const group of groups.slice(0, 3)) {
    const members = categories.filter(c => c.group === group)
    if (groups.length > 1) {
      await floor(page, group, inGroup(group)).click()
      await expect(floor(page, group, inGroup(group))).toHaveAttribute("aria-checked", "true")
      await expect(total(page)).toHaveText(String(inGroup(group).length))
      await expect(cards(page)).toHaveCount(shown(inGroup(group)))
    }
    if (members.length < 2) { await expect(chips).toHaveCount(0); continue }
    await expect(chips.getByRole("radio")).toHaveCount(members.length + 1)
    for (const category of members) await expect(chip(page, category.name, inCategory(category.name))).toBeVisible()
    const last = members[members.length - 1]
    await chip(page, last.name, inCategory(last.name)).click()
    await expect(chip(page, last.name, inCategory(last.name))).toHaveAttribute("aria-checked", "true")
    await expect(total(page)).toHaveText(String(inCategory(last.name).length))
    await expect(cards(page)).toHaveCount(shown(inCategory(last.name)))
    for (const card of await cards(page).all()) await expect(card.locator(".cat")).toHaveText(last.name)
  }

  // Keyboard: one tab stop per row, arrows move and choose, Home and End jump.
  const group = groups[0], members = categories.filter(c => c.group === group)
  await command(page, "/explore")
  if (groups.length > 1) {
    const all = floors.getByRole("radio").first()
    await all.focus()
    await page.keyboard.press("ArrowRight")
    await expect(floor(page, group, inGroup(group))).toBeFocused()
    await expect(floor(page, group, inGroup(group))).toHaveAttribute("aria-checked", "true")
    await expect(floors.locator("[tabindex='0']")).toHaveCount(1)
    await expect(total(page)).toHaveText(String(inGroup(group).length))
    await page.keyboard.press("End")
    await expect(floor(page, groups[groups.length - 1], inGroup(groups[groups.length - 1]))).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await expect(all).toBeFocused()
    await expect(total(page)).toHaveText(String(projects.length))
    await page.keyboard.press("ArrowRight")
  }
  if (members.length > 1) {
    await chips.getByRole("radio").first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(chip(page, members[0].name, inCategory(members[0].name))).toBeFocused()
    await expect(chip(page, members[0].name, inCategory(members[0].name))).toHaveAttribute("aria-checked", "true")
    await expect(total(page)).toHaveText(String(inCategory(members[0].name).length))
    await page.keyboard.press("End")
    const last = members[members.length - 1]
    await expect(chip(page, last.name, inCategory(last.name))).toBeFocused()
    await expect(total(page)).toHaveText(String(inCategory(last.name).length))
    await page.keyboard.press("Home")
    await expect(chips.getByRole("radio").first()).toBeFocused()
    await expect(total(page)).toHaveText(String(inGroup(group).length))
    await expect(chips.locator("[tabindex='0']")).toHaveCount(1)
  }
})

test("a source-only listing says so, links to its source and never asks the launcher", async ({page}) => {
  test.skip(!listings.length, "The catalog has no source-only listings yet")
  const listing = listings[0]
  await load(page)
  await field(page).fill(listing.repository)
  const card = cards(page).filter({has: page.getByRole("button", {name: "About " + listing.name, exact: true})}).first()
  await expect(card).toHaveAttribute("data-state", "listing")
  await expect(card.locator(".cover .lamp")).toHaveText("Source only")
  if (listing.origin) await expect(card).toContainText("via " + listing.origin)
  await expect(card.getByRole("link", {name: "View " + listing.name + " source on " + forge(listing)})).toHaveAttribute("href", source(listing))
  await expect(card.getByRole("button", {name: /Details/})).toBeVisible()
  await expect(card.getByRole("button", {name: /Play/})).toHaveCount(0)
  await card.getByRole("button", {name: /Details/}).click()
  await expect(dialog(page).getByRole("status")).toContainText("Source only")
  if (listing.origin) await expect(dialog(page)).toContainText(listing.origin)
  await expect(dialog(page).getByRole("link", {name: /source on/})).toHaveAttribute("href", source(listing))
  await expect(dialog(page).getByRole("link", {name: "Open " + listing.repository + " on " + forge(listing) + " in a new tab"})).toBeVisible()
  await expect(dialog(page).getByRole("link", {name: /^Run /})).toHaveCount(0)
  await expect(dialog(page)).not.toContainText("Checking trial availability")
  await page.keyboard.press("Escape")
  // The same through the command bar, and for a few more listings.
  for (const other of listings.slice(0, 4)) {
    await command(page, "/run " + other.id)
    await expect(dialog(page).getByRole("heading")).toHaveText(other.name)
    await expect(dialog(page).getByRole("status")).toContainText("Source only")
    await page.keyboard.press("Escape")
  }
  // Trials only leaves listings out, and the toggle is one click away.
  await field(page).fill(listing.repository)
  await page.getByRole("button", {name: /Trials only/}).click()
  await expect(page.getByRole("button", {name: "About " + listing.name, exact: true})).toHaveCount(0)
  await page.waitForTimeout(400)
  expect(asked).toEqual([])
})

test("top scores sort by stars and show them as a score", async ({page}) => {
  await load(page)
  const order = page.getByRole("radiogroup", {name: "Order"})
  if (!scored.length) {
    await expect(order).toHaveCount(0)
    await expect(page.locator(".score")).toHaveCount(0)
    return
  }
  const names = async () => (await cards(page).getByRole("heading").allTextContents())
  expect(await names()).toEqual(projects.slice(0, pageSize).map(p => p.name))
  const firstScored = projects.findIndex(p => p.stars !== undefined)
  if (firstScored < pageSize) {
    const stars = projects[firstScored].stars!
    await expect(cards(page).nth(firstScored).locator(".score")).toContainText(stars.toLocaleString("en-US") + (stars === 1 ? " star" : " stars"))
  }
  const unscored = projects.findIndex(p => p.stars === undefined)
  if (unscored >= 0 && unscored < pageSize) await expect(cards(page).nth(unscored).locator(".score")).toHaveCount(0)

  await order.getByRole("radio", {name: "Top scores"}).click()
  const ranked = topScores(projects)
  expect(await names()).toEqual(ranked.slice(0, pageSize).map(p => p.name))
  await expect(cards(page).first().locator(".rank")).toHaveText("1ST")
  const counts = ranked.slice(0, pageSize).map(p => p.stars ?? -1)
  expect([...counts].sort((a, b) => b - a)).toEqual(counts)
  // The sort holds inside a filter and in the score table.
  await page.getByRole("button", {name: /Trials only/}).click()
  expect(await names()).toEqual(topScores(trials).slice(0, pageSize).map(p => p.name))
  await page.getByRole("button", {name: "List view"}).click()
  expect(await names()).toEqual(topScores(trials).slice(0, pageSize).map(p => p.name))
  await page.getByRole("button", {name: /Trials only/}).click()
  // Arrow keys work on the order control too.
  await order.getByRole("radio", {name: "Top scores"}).focus()
  await page.keyboard.press("ArrowLeft")
  await expect(order.getByRole("radio", {name: "Default"})).toHaveAttribute("aria-checked", "true")
  expect(await names()).toEqual(projects.slice(0, pageSize).map(p => p.name))
  await expect(page.locator(".rank")).toHaveCount(0)
})

test("attract mode animates, pauses with a saved control and respects reduced motion", async ({page}) => {
  await page.emulateMedia({reducedMotion: "no-preference"})
  await load(page)
  const hero = page.locator(".hero")
  await expect(page.locator(".terminal-mark")).toBeVisible()
  await expect(hero.locator(".marquee svg")).toBeVisible()
  await expect(hero.locator(".scene .cabinet").first()).toBeVisible()
  await expect.poll(() => hero.evaluate(el => el.getAnimations({subtree: true}).filter(a => a.playState === "running").length)).toBeGreaterThan(5)
  await page.locator("summary").click()
  await page.getByText("Pause attract mode").click()
  await page.reload()
  await page.waitForSelector("html[data-arcade=ready]")
  expect(await hero.evaluate(el => el.getAnimations({subtree: true}).every(a => a.playState === "paused"))).toBe(true)
  await page.locator("summary").click()
  await page.getByText("Resume attract mode").click()
  await expect.poll(() => hero.evaluate(el => el.getAnimations({subtree: true}).filter(a => a.playState === "running").length)).toBeGreaterThan(5)
  await page.emulateMedia({reducedMotion: "reduce"})
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  await expect(page.getByText("Pause attract mode")).toBeHidden()
})

test("details say what the launcher answered and never start a session", async ({page}) => {
  const sample = trials[0]
  const about = page.getByRole("button", {name: "About " + sample.name, exact: true})
  const run = dialog(page).getByRole("link", {name: "Run " + sample.name + " in a new tab"})
  await load(page)
  configured = false
  await about.click()
  await expect(dialog(page).getByRole("status")).toHaveText("Trial offline right now")
  await expect(run).toHaveCount(0)
  await page.keyboard.press("Escape")

  configured = true
  await about.click()
  await expect(dialog(page).getByRole("status")).toHaveText("Free trial · 10 minutes · No sign-up")
  await expect(run).toHaveAttribute("href", sample.pilot!)
  await page.keyboard.press("Escape")

  // While the launcher has not answered yet, and when it cannot be reached.
  let release = () => {}
  await page.route(launcher, async route => {
    await new Promise<void>(resolve => { release = resolve })
    return route.abort()
  })
  await about.click()
  await expect(dialog(page).getByRole("status")).toHaveText("Checking trial availability…")
  await expect(run).toHaveCount(0)
  release()
  await expect(dialog(page).getByRole("status")).toHaveText("Trial temporarily unavailable")
  await expect(run).toHaveCount(0)
  await page.keyboard.press("Escape")
  await page.unroute(launcher)
  await page.route(launcher, route => {
    const project = new URL(route.request().url()).searchParams.get("project") || ""
    asked.push({method: route.request().method(), project})
    return route.fulfill({headers: {"Access-Control-Allow-Origin": "*"}, json: {project, configured: true, speech: false}})
  })

  const voice = trials.find(p => p.id === "voicestudio")
  if (voice) {
    await command(page, "/run voicestudio")
    await expect(dialog(page).getByRole("status")).toHaveText("Free trial · 10 minutes · No sign-up · Sample audio only")
    await expect(dialog(page).getByRole("link", {name: /Run VoiceStudio/})).toHaveAttribute("href", voice.pilot!)
    await page.keyboard.press("Escape")
  }
  for (const other of trials.slice(1, 5)) {
    await command(page, "/run " + other.id)
    await expect(dialog(page).getByRole("link", {name: "Run " + other.name + " in a new tab"})).toHaveAttribute("href", other.pilot!)
    await expect(dialog(page)).toContainText(other.summary)
    await page.keyboard.press("Escape")
  }
  expect(asked.length).toBeGreaterThan(0)
  expect(asked.filter(request => request.method !== "GET")).toEqual([])
})

test("project details link to each repository and the exact source build", async ({page}) => {
  await load(page)
  for (const project of core) {
    await page.getByRole("button", {name: "About " + project.name, exact: true}).first().click()
    const repo = dialog(page).getByRole("link", {name: "Open " + project.repository + " on GitHub in a new tab"})
    const base = "https://github.com/" + project.repository
    await expect(repo).toBeVisible()
    await expect(repo).toHaveAttribute("href", base)
    await expect(repo).toHaveAttribute("target", "_blank")
    await expect(repo).toHaveAttribute("rel", "noopener noreferrer")
    await expect(dialog(page).getByRole("link", {name: /source on GitHub/})).toHaveAttribute("href", base + "/tree/" + project.revision)
    await page.keyboard.press("Escape")
  }
})

test("show all sources, filter trials and never request pending launches", async ({page}) => {
  await load(page)
  const toggle = page.getByRole("button", {name: /Trials only/})
  await toggle.click()
  await expect(total(page)).toHaveText(String(trials.length))
  for (const card of await cards(page).all()) await expect(card).toHaveAttribute("data-state", "trial")
  const input = field(page)
  const pending = projects.find(p => !!p.pending)
  if (pending) {
    await input.fill(pending.repository)
    await expect(cards(page)).toHaveCount(0)
    await toggle.click()
    await page.getByRole("button", {name: "About " + pending.name, exact: true}).click()
    await expect(dialog(page)).toContainText(pending.pending!)
    await expect(dialog(page).getByRole("link", {name: /Run /})).toHaveCount(0)
    await page.keyboard.press("Escape")
  } else await toggle.click()
  expect(asked).toEqual([])
  const elsewhere = trials.find(p => p.host === "gitlab.com")
  if (elsewhere) {
    await input.fill(elsewhere.repository)
    await page.getByRole("button", {name: "About " + elsewhere.name, exact: true}).click()
    await expect(dialog(page).getByRole("link", {name: /source on gitlab.com/})).toHaveAttribute("href", source(elsewhere))
    await expect(dialog(page).getByRole("link", {name: "Run " + elsewhere.name + " in a new tab"})).toBeVisible()
    expect(asked).toEqual([{method: "GET", project: elsewhere.id}])
  }
  // The start button in the hall is the other way to the trials.
  await page.keyboard.press("Escape")
  await command(page, "/explore")
  await page.getByRole("button", {name: /Press start/}).click()
  await expect(toggle).toHaveAttribute("aria-pressed", "true")
  await expect(total(page)).toHaveText(String(trials.length))
  await expect(page.locator("#catalog")).toBeInViewport()
})

test("wording: free trials, no invitations, and nothing loaded from another site", async ({page}) => {
  const requests: string[] = []
  page.on("request", request => requests.push(request.url()))
  await load(page)
  await page.evaluate(() => document.fonts.ready)
  const description = "Browse open-source projects, read the source and try one free in a disposable sandbox for 10 minutes."
  await expect(page.locator("meta[name=description]")).toHaveAttribute("content", description)
  expect(description + " " + await page.title()).not.toMatch(forbidden)
  expect(ownWords(await page.locator("body").innerText())).not.toMatch(forbidden)
  await page.getByRole("button", {name: "Help and commands"}).click()
  expect(await dialog(page).innerText()).not.toMatch(forbidden)
  await page.keyboard.press("Escape")
  await page.keyboard.press("/")
  await expect(options(page)).toHaveCount(commands.length)
  expect(await page.locator(".palette").innerText()).not.toMatch(forbidden)
  // Labels that are read out but not shown.
  const spoken = await page.locator("[aria-label], [title]").evaluateAll(els => els.map(el => (el.getAttribute("aria-label") || "") + " " + (el.getAttribute("title") || "")).join(" "))
  expect(ownWords(spoken)).not.toMatch(forbidden)
  const origin = new URL(page.url()).origin
  const outside = () => requests.filter(url => !url.startsWith(origin + "/") && !url.startsWith("data:"))
  expect(outside()).toEqual([])
  await command(page, "/run " + trials[0].id)
  await expect(dialog(page).getByRole("status")).toHaveText(/Free trial · 10 minutes · No sign-up/)
  expect(ownWords(await dialog(page).innerText())).not.toMatch(forbidden)
  await page.keyboard.press("Escape")
  const pending = projects.find(p => !!p.pending)
  if (pending) {
    await command(page, "/run " + pending.id)
    await expect(dialog(page).getByRole("heading")).toHaveText(pending.name)
    expect(ownWords(await dialog(page).innerText())).not.toMatch(forbidden)
  }
  // The one address outside the site is the launcher's availability check, answered by this test.
  expect(outside().length).toBeGreaterThan(0)
  expect(outside().every(url => url.startsWith(launcher.slice(0, -2)))).toBe(true)
})

for (const width of [320, 390, 768, 1024, 1440]) {
  test("layout at " + width + ": no sideways scroll, in any view", async ({page}) => {
    await page.setViewportSize({width, height: 850})
    await load(page)
    await page.evaluate(() => document.fonts.ready)
    const fits = async (what: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth), what).toBeLessThanOrEqual(width)
    await fits("first screen")
    expect(await page.locator("article img").evaluateAll(els => els.every(e => (e as HTMLImageElement).naturalWidth > 0))).toBe(true)
    if (process.env.CAPTURE === "yes" && (width === 1440 || width === 390)) {
      await page.screenshot({path: "/tmp/arcade-" + width + ".png", fullPage: true})
    }
    // Every page of cards, so the longest names and labels are on screen.
    while (await page.getByRole("button", {name: /Show .* more/}).count()) await page.getByRole("button", {name: /Show .* more/}).click()
    await expect(cards(page)).toHaveCount(projects.length)
    await fits("all cards")
    await page.getByRole("button", {name: "List view"}).click()
    await fits("score table")
    await page.getByRole("button", {name: "Grid view"}).click()
    for (const group of groups.length > 1 ? groups : []) {
      await floor(page, group, inGroup(group)).click()
      await fits("floor " + group)
    }
    await page.keyboard.press("/")
    await expect(options(page)).toHaveCount(commands.length)
    await fits("palette")
    const box = await page.locator(".palette").boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width)
    await field(page).fill("/run ")
    await fits("project list")
    await command(page, "/explore")
    await page.getByRole("button", {name: "About " + core[0].name, exact: true}).click()
    await expect(dialog(page)).toContainText(core[0].repository.toLowerCase().split("/")[0])
    await expect(dialog(page).getByRole("link", {name: "Open " + core[0].repository + " on GitHub in a new tab"})).toBeVisible()
    expect(await dialog(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await fits("details")
    if (process.env.CAPTURE === "yes" && width === 390) await page.screenshot({path: "/tmp/arcade-details.png"})
    await page.keyboard.press("Escape")
    await page.getByRole("button", {name: "Help and commands"}).click()
    expect(await dialog(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await fits("help")
  })
}

for (const width of [390, 1440]) {
  test("hydration moves nothing at " + width, async ({page, browser, baseURL}) => {
    // The page as served, with scripts off, against the page once it is interactive.
    const measure = (target: Page) => target.evaluate(async () => {
      await document.fonts.ready
      const marks = "header .logo, nav button, summary, .hud span, .marquee svg, .tagline, form[role=search], .slash, .said, .start, .scene svg, .toolbar h2, .toolbar button, [role=radio], article, article h3, article .run, footer"
      return [...document.querySelectorAll(marks)].map(el => {
        const box = el.getBoundingClientRect()
        return [box.x, box.y + scrollY, box.width, box.height].map(n => Math.round(n * 2) / 2).join(" ")
      })
    })
    const context = await browser.newContext({javaScriptEnabled: false, viewport: {width, height: 850}, baseURL})
    const served = await context.newPage()
    await served.goto("/")
    const before = await measure(served)
    await context.close()
    await page.setViewportSize({width, height: 850})
    await page.addInitScript(([theme, id]) => {
      localStorage.setItem("repo-arcade-theme", theme)
      localStorage.setItem("repo-arcade-saved", JSON.stringify([id]))
      localStorage.setItem("repo-arcade-motion", "paused")
    }, [themes[1], projects[0].id])
    await load(page)
    await expect(page.getByRole("button", {name: /Saved/})).toContainText("01")
    expect(before.length).toBeGreaterThan(40)
    expect(await measure(page)).toEqual(before)
  })
}

for (const width of [390, 1440]) {
  test("tap targets are at least 40 pixels at " + width, async ({page}) => {
    await page.setViewportSize({width, height: 850})
    await load(page)
    await page.evaluate(() => document.fonts.ready)
    const small = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("a, button, summary, input, [role=option]")]
      .filter(el => el.checkVisibility() && el.getClientRects().length > 0)
      .map(el => ({name: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40), ...(({width, height}) => ({width, height}))(el.getBoundingClientRect())}))
      .filter(box => box.width < 39.5 || box.height < 39.5))
    expect(await small(), "catalog").toEqual([])
    if (groups.length > 1) await floor(page, groups[0], inGroup(groups[0])).click()
    await page.getByRole("button", {name: "List view"}).click()
    expect(await small(), "score table").toEqual([])
    await page.locator("summary").click()
    expect(await small(), "tint menu").toEqual([])
    await page.keyboard.press("Escape")
    await page.keyboard.press("/")
    await expect(options(page)).toHaveCount(commands.length)
    expect(await small(), "palette").toEqual([])
    await command(page, "/run " + trials[0].id)
    await expect(dialog(page).getByRole("link", {name: /^Run /})).toBeVisible()
    expect(await small(), "details").toEqual([])
    await page.keyboard.press("Escape")
    await command(page, "/help")
    expect(await small(), "help").toEqual([])
  })
}

test("text contrast is at least 4.5 to 1 in every tint", async ({page}) => {
  await page.emulateMedia({reducedMotion: "reduce"})
  await load(page)
  await page.evaluate(() => document.fonts.ready)
  // Each run of text against the nearest solid colour behind it, with see-through layers blended in.
  const weak = () => page.evaluate(() => {
    const parse = (color: string) => { const m = color.match(/[\d.]+/g)!.map(Number); return {r: m[0], g: m[1], b: m[2], a: m[3] ?? 1} }
    const over = (top: {r: number, g: number, b: number, a: number}, under: {r: number, g: number, b: number}) =>
      ({r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a)})
    const light = ({r, g, b}: {r: number, g: number, b: number}) => {
      const [x, y, z] = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
      return 0.2126 * x + 0.7152 * y + 0.0722 * z
    }
    const found: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement!
      if (!node.textContent!.trim() || !el.checkVisibility({opacityProperty: true, visibilityProperty: true}) || el.closest(".sr-only, [hidden]")) continue
      const rect = el.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) continue
      const layers: {r: number, g: number, b: number, a: number}[] = []
      let opacity = 1
      for (let up: HTMLElement | null = el; up; up = up.parentElement) {
        const style = getComputedStyle(up)
        opacity *= Number(style.opacity)
        const fill = parse(style.backgroundColor)
        if (fill.a > 0) layers.push(fill)
        if (fill.a === 1) break
      }
      let back = {r: 6, g: 6, b: 9}
      for (const layer of layers.reverse()) back = over(layer, back)
      const ink = parse(getComputedStyle(el).color)
      const front = over({...ink, a: ink.a * opacity}, back)
      const ratio = (Math.max(light(front), light(back)) + 0.05) / (Math.min(light(front), light(back)) + 0.05)
      if (ratio < 4.5) found.push(node.textContent!.trim().slice(0, 30) + " " + ratio.toFixed(2))
    }
    return [...new Set(found)]
  })
  for (const theme of themes) {
    await command(page, "/theme " + theme.toLowerCase())
    await command(page, "/explore")
    expect(await weak(), theme + " catalog").toEqual([])
    if (groups.length > 1) await floor(page, groups[0], inGroup(groups[0])).click()
    await page.getByRole("button", {name: /Trials only/}).click()
    await page.getByRole("button", {name: "List view"}).click()
    expect(await weak(), theme + " score table").toEqual([])
    await page.getByRole("button", {name: "Grid view"}).click()
    await field(page).fill("/")
    await expect(options(page)).toHaveCount(commands.length)
    expect(await weak(), theme + " palette").toEqual([])
    await field(page).fill("/zzz")
    expect(await weak(), theme + " unknown command").toEqual([])
    await command(page, "/run " + trials[0].id)
    await expect(dialog(page).getByRole("link", {name: /^Run /})).toBeVisible()
    expect(await weak(), theme + " details").toEqual([])
    await page.keyboard.press("Escape")
    await command(page, "/help")
    expect(await weak(), theme + " help").toEqual([])
    await page.keyboard.press("Escape")
    await field(page).fill("nonsense-that-matches-nothing")
    expect(await weak(), theme + " empty").toEqual([])
  }
})
