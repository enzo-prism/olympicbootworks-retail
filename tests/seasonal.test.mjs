import assert from "node:assert/strict"
import test from "node:test"
import vm from "node:vm"
import { readFile } from "node:fs/promises"
import { loadTypescriptModule } from "./load-typescript-module.mjs"

const seasonal = await loadTypescriptModule("../lib/seasonal.ts", import.meta.url)
const { christmas2026, isSeasonInRange, buildSeasonScript, activeSeason } = seasonal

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
  class FixedDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [now]))
    }
  }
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
  }
  vm.runInNewContext(buildSeasonScript(christmas2026), context)
  return {
    season: attrs.get("data-ob-season") ?? null,
    motion: attrs.get("data-ob-motion") ?? null,
    icon: icon.get("href"),
    iconSizes: icon.get("sizes") ?? null,
    local: localStorage.map,
    session: sessionStorage.map,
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
