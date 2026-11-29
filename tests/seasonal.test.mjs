import assert from "node:assert/strict"
import test from "node:test"
import vm from "node:vm"
import { readFile } from "node:fs/promises"
import { loadTypescriptModule } from "./load-typescript-module.mjs"

const seasonal = await loadTypescriptModule("../lib/seasonal.ts", import.meta.url)
const { christmas2026, isSeasonInRange, buildSeasonScript, activeSeason, seasonPhase, seasonDaypart, seasonSunsetMinutes } =
  seasonal

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8")

test("Christmas runs Nov 27 through Dec 31 on Tahoe (Pacific) time", () => {
  assert.equal(activeSeason, christmas2026)
  // Midnight Pacific (PST, UTC-8) is 08:00 UTC.
  assert.equal(isSeasonInRange(christmas2026, new Date("2026-11-27T07:59:59Z")), false, "Thanksgiving night")
  assert.equal(isSeasonInRange(christmas2026, new Date("2026-11-27T08:00:00Z")), true, "Nov 27 midnight")
  assert.equal(isSeasonInRange(christmas2026, new Date("2026-12-25T20:00:00Z")), true, "Christmas Day")
  assert.equal(isSeasonInRange(christmas2026, new Date("2027-01-01T07:59:59Z")), true, "New Year's Eve 11:59 PM")
  assert.equal(isSeasonInRange(christmas2026, new Date("2027-01-01T08:00:00Z")), false, "New Year's Day")
  assert.equal(isSeasonInRange(christmas2026, new Date("2026-11-26T20:00:00Z")), false, "Thanksgiving Day")
})

function makeStorage(initial = {}, { broken = false } = {}) {
  const map = new Map(Object.entries(initial))
  const fail = () => {
    throw new Error("blocked")
  }
  return {
    map,
    getItem: broken ? fail : (k) => (map.has(k) ? map.get(k) : null),
    setItem: broken ? fail : (k, v) => map.set(k, String(v)),
    removeItem: broken ? fail : (k) => map.delete(k),
  }
}

/** Run the head script against a stub browser and report what it did. */
function runHeadScript({ now, search = "", local = {}, session = {}, reducedMotion = false, saveData = false, brokenStorage = false, throwOnAttr = false }) {
  const attrs = new Map()
  const icon = new Map([["href", "/favicon.png"], ["sizes", "32x32"]])
  const iconLink = {
    getAttribute: (k) => (icon.has(k) ? icon.get(k) : null),
    setAttribute: (k, v) => icon.set(k, v),
    removeAttribute: (k) => icon.delete(k),
  }
  const html = {
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    setAttribute: (k, v) => {
      if (throwOnAttr) throw new Error("boom")
      attrs.set(k, v)
    },
  }
  const localStorage = makeStorage(local, { broken: brokenStorage })
  const sessionStorage = makeStorage(session, { broken: brokenStorage })
  const RealDate = Date
  const clock = { now }
  class FixedDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [clock.now]))
    }
  }
  const ticks = []
  const window = {
    location: { search },
    localStorage,
    sessionStorage,
    matchMedia: (q) => ({ matches: q.includes("no-preference") ? !reducedMotion : reducedMotion }),
  }
  const context = {
    window,
    document: { documentElement: html, head: {}, querySelectorAll: () => [iconLink] },
    navigator: { connection: { saveData } },
    MutationObserver: class {
      observe() {}
    },
    URLSearchParams,
    Intl,
    Date: FixedDate,
    setInterval: (fn, ms) => ticks.push({ fn, ms }),
  }
  vm.runInNewContext(buildSeasonScript(christmas2026), context)
  return {
    season: attrs.get("data-ob-season") ?? null,
    motion: attrs.get("data-ob-motion") ?? null,
    phase: attrs.get("data-ob-phase") ?? null,
    daypart: attrs.get("data-ob-daypart") ?? null,
    paused: attrs.get("data-ob-paused") ?? null,
    icon: icon.get("href"),
    iconSizes: icon.get("sizes") ?? null,
    local: localStorage.map,
    session: sessionStorage.map,
    ticks,
    /** Move the stub clock and fire the interval the script registered. */
    advance(to) {
      clock.now = to
      for (const t of ticks) t.fn()
      return { phase: attrs.get("data-ob-phase") ?? null, daypart: attrs.get("data-ob-daypart") ?? null }
    },
  }
}

const IN_SEASON = "2026-12-10T18:00:00Z"
const BEFORE = "2026-11-20T18:00:00Z"
const AFTER = "2027-01-05T18:00:00Z"

test("head script turns the season on in range, with motion and the seasonal favicon", () => {
  const r = runHeadScript({ now: IN_SEASON })
  assert.equal(r.season, "christmas")
  assert.equal(r.motion, "ok")
  assert.equal(r.icon, christmas2026.icon)
  assert.equal(r.iconSizes, null)
})

test("head script leaves the site alone outside the season", () => {
  for (const now of [BEFORE, AFTER, "2026-11-27T07:59:59Z", "2027-01-01T08:00:00Z"]) {
    const r = runHeadScript({ now })
    assert.equal(r.season, null, now)
    assert.equal(r.motion, null, now)
    assert.equal(r.icon, "/favicon.png", now)
  }
  assert.equal(runHeadScript({ now: "2026-11-27T08:00:00Z" }).season, "christmas")
  assert.equal(runHeadScript({ now: "2027-01-01T07:59:59Z" }).season, "christmas")
})

test("?season=christmas previews out of season and sticks for the tab", () => {
  const r = runHeadScript({ now: BEFORE, search: "?season=christmas" })
  assert.equal(r.season, "christmas")
  assert.equal(r.session.get("ob-season-preview"), "1")
  const next = runHeadScript({ now: BEFORE, session: { "ob-season-preview": "1" } })
  assert.equal(next.season, "christmas")
})

test("?season=off opts out and persists; ?season=auto resets", () => {
  const off = runHeadScript({ now: IN_SEASON, search: "?season=off", session: { "ob-season-preview": "1" } })
  assert.equal(off.season, null)
  assert.equal(off.local.get("ob-season"), "off")
  assert.equal(off.session.has("ob-season-preview"), false)

  const later = runHeadScript({ now: IN_SEASON, local: { "ob-season": "off" } })
  assert.equal(later.season, null, "opt-out persists across visits")

  const reset = runHeadScript({ now: IN_SEASON, search: "?season=auto", local: { "ob-season": "off" } })
  assert.equal(reset.season, "christmas")
  assert.equal(reset.local.has("ob-season"), false)

  const resetOut = runHeadScript({ now: BEFORE, search: "?season=auto", session: { "ob-season-preview": "1" } })
  assert.equal(resetOut.season, null)
  assert.equal(resetOut.session.has("ob-season-preview"), false)
})

test("no motion for reduced-motion or Save-Data visitors", () => {
  const rm = runHeadScript({ now: IN_SEASON, reducedMotion: true })
  assert.equal(rm.season, "christmas")
  assert.equal(rm.motion, null)
  const sd = runHeadScript({ now: IN_SEASON, saveData: true })
  assert.equal(sd.season, "christmas")
  assert.equal(sd.motion, null)
})

test("head script fails closed", () => {
  assert.doesNotThrow(() => runHeadScript({ now: IN_SEASON, throwOnAttr: true }))
  // Blocked storage still follows the calendar.
  assert.equal(runHeadScript({ now: IN_SEASON, brokenStorage: true }).season, "christmas")
  assert.equal(runHeadScript({ now: BEFORE, brokenStorage: true }).season, null)
})

// Pacific midnight is 08:00 UTC in December (PST, UTC-8).
test("phase arc: advent, then eve at local midnight Dec 24, newyear at Dec 26, off at Jan 1", () => {
  const at = (iso) => seasonPhase(christmas2026, new Date(iso))
  assert.equal(at("2026-11-27T08:00:00Z"), "advent", "opening day")
  assert.equal(at("2026-12-24T07:59:59Z"), "advent", "Dec 23, 11:59 PM")
  assert.equal(at("2026-12-24T08:00:00Z"), "eve", "Dec 24 midnight")
  assert.equal(at("2026-12-26T07:59:59Z"), "eve", "Christmas night 11:59 PM")
  assert.equal(at("2026-12-26T08:00:00Z"), "newyear", "Dec 26 midnight")
  assert.equal(at("2027-01-01T07:59:59Z"), "newyear", "New Year's Eve 11:59 PM")
  assert.equal(isSeasonInRange(christmas2026, new Date("2027-01-01T08:00:00Z")), false, "Jan 1 midnight: off")

  for (const [iso, phase] of [
    ["2026-12-24T07:59:59Z", "advent"],
    ["2026-12-24T08:00:00Z", "eve"],
    ["2026-12-26T07:59:59Z", "eve"],
    ["2026-12-26T08:00:00Z", "newyear"],
    ["2027-01-01T07:59:59Z", "newyear"],
  ]) {
    assert.equal(runHeadScript({ now: iso }).phase, phase, `head script ${iso}`)
  }
  const jan1 = runHeadScript({ now: "2027-01-01T08:00:00Z" })
  assert.equal(jan1.season, null)
  assert.equal(jan1.phase, null, "no phase once the season is over")
  assert.equal(jan1.daypart, null)
})

test("daypart: dusk runs 30 minutes either side of the Tahoe sunset, night until sunrise", () => {
  // Dec 10 is in the Dec 8 week: sunset 16:33 PST, so dusk 16:03 to 17:03 (00:03 to 01:03 UTC on Dec 11).
  assert.equal(seasonSunsetMinutes(christmas2026, new Date("2026-12-10T20:00:00Z")), 16 * 60 + 33)
  const at = (iso) => seasonDaypart(christmas2026, new Date(iso))
  assert.equal(at("2026-12-10T20:00:00Z"), "day", "noon")
  assert.equal(at("2026-12-11T00:02:59Z"), "day", "16:02:59")
  assert.equal(at("2026-12-11T00:03:00Z"), "dusk", "16:03 dusk opens")
  assert.equal(at("2026-12-11T01:02:59Z"), "dusk", "17:02:59")
  assert.equal(at("2026-12-11T01:03:00Z"), "night", "17:03 dusk closes")
  assert.equal(at("2026-12-11T08:00:00Z"), "night", "midnight")
  assert.equal(at("2026-12-11T15:04:59Z"), "night", "07:04:59")
  assert.equal(at("2026-12-11T15:05:00Z"), "day", "07:05 sunrise")
  // Late December sunsets drift later: Dec 29 week is 16:42, so 16:15 is still day.
  assert.equal(at("2026-12-30T00:11:59Z"), "day", "Dec 29, 16:11:59")
  assert.equal(at("2026-12-30T00:12:00Z"), "dusk", "Dec 29, 16:12")

  for (const [iso, daypart] of [
    ["2026-12-11T00:02:59Z", "day"],
    ["2026-12-11T00:03:00Z", "dusk"],
    ["2026-12-11T01:02:59Z", "dusk"],
    ["2026-12-11T01:03:00Z", "night"],
    ["2026-12-11T15:05:00Z", "day"],
  ]) {
    assert.equal(runHeadScript({ now: iso }).daypart, daypart, `head script ${iso}`)
  }
})

test("head script re-checks the arc every 10 minutes while the tab is open", () => {
  const r = runHeadScript({ now: "2026-12-11T00:00:00Z" })
  assert.equal(r.daypart, "day")
  assert.equal(r.ticks.length, 1)
  assert.equal(r.ticks[0].ms, 10 * 60 * 1000)
  assert.deepEqual(r.advance("2026-12-11T00:10:00Z"), { phase: "advent", daypart: "dusk" })
  assert.deepEqual(r.advance("2026-12-24T08:00:00Z"), { phase: "eve", daypart: "night" })
})

test("?phase and ?daypart preview only while the season is on", () => {
  const eve = runHeadScript({ now: IN_SEASON, search: "?season=christmas&phase=eve&daypart=night" })
  assert.equal(eve.phase, "eve")
  assert.equal(eve.daypart, "night")
  assert.equal(runHeadScript({ now: IN_SEASON, search: "?phase=newyear&daypart=dusk" }).phase, "newyear")
  assert.equal(runHeadScript({ now: IN_SEASON, search: "?daypart=dusk" }).daypart, "dusk")
  const bogus = runHeadScript({ now: IN_SEASON, search: "?phase=easter&daypart=noon" })
  assert.equal(bogus.phase, "advent", "unknown phase falls back to the calendar")
  assert.equal(bogus.daypart, "day", "unknown daypart falls back to the clock")
  for (const search of ["?phase=eve&daypart=night", "?season=off&phase=eve&daypart=night"]) {
    const r = runHeadScript({ now: search.includes("off") ? IN_SEASON : BEFORE, search })
    assert.equal(r.season, null, search)
    assert.equal(r.phase, null, search)
    assert.equal(r.daypart, null, search)
  }
})

test("pause choice persists and only applies while the season is on", () => {
  const paused = runHeadScript({ now: IN_SEASON, local: { "ob-season-paused": "1" } })
  assert.equal(paused.paused, "true")
  assert.equal(runHeadScript({ now: IN_SEASON }).paused, null)
  assert.equal(runHeadScript({ now: BEFORE, local: { "ob-season-paused": "1" } }).paused, null)
  assert.equal(runHeadScript({ now: IN_SEASON, brokenStorage: true }).paused, null, "blocked storage fails closed")
})

test("seasonal layer is decorative and leaves holiday hours untouched", async () => {
  const locations = await read("data/locations.ts")
  assert.match(locations, /Closed Thanksgiving Day \(Nov 26\) and Christmas Day \(Dec 25\)/)
  const lib = await read("lib/seasonal.ts")
  assert.doesNotMatch(lib, /^import /m, "lib/seasonal.ts must stay import-free")
  const layout = await read("app/layout.tsx")
  assert.match(layout, /buildSeasonScript\(activeSeason\)/)
  const css = await read("app/globals.css")
  assert.match(css, /prefers-reduced-motion: no-preference/)
  assert.match(css, /html\[data-ob-season="christmas"\]/)
})
