/* ------------------------------------------------------------------
 * Seasonal design layer (Christmas 2026).
 *
 * The root layout runs a tiny inline <head> script (`buildSeasonScript`)
 * that sets <html data-ob-season="christmas"> before first paint. Every
 * seasonal style in app/globals.css ("Seasonal layer") is keyed off that
 * attribute, so decorations switch on and off on the shops' local calendar
 * day without a redeploy, never shift the layout, and cost nothing out of
 * season (their art is CSS background images that only load when shown).
 *
 * Decorative only: no hours, closures, offers or claims live here. Holiday
 * closures stay in data/locations.ts.
 *
 * This module has no imports so tests/seasonal.test.mjs can load it.
 * ------------------------------------------------------------------ */

export const SEASON_ATTRIBUTE = "data-ob-season"
/** Set alongside the season when motion is allowed (no reduced motion, no Save-Data). */
export const SEASON_MOTION_ATTRIBUTE = "data-ob-motion"

/** `?season=christmas` previews, `?season=off` opts out, `?season=auto` resets. */
export const SEASON_QUERY_PARAM = "season"
/** localStorage: "off" keeps decorations off in this browser. */
export const SEASON_OPT_OUT_KEY = "ob-season"
/** sessionStorage: "1" forces the season on for this tab (previews and QA). */
export const SEASON_PREVIEW_KEY = "ob-season-preview"

export type SeasonName = "christmas"

export type SeasonalTheme = {
  readonly id: string
  readonly name: SeasonName
  /** Inclusive local calendar days (YYYY-MM-DD) in `timeZone`. */
  readonly startsOn: string
  readonly endsOn: string
  readonly timeZone: string
  /** Seasonal favicon swapped in while the season is on. */
  readonly icon: string
}

/** Christmas: the day after Thanksgiving through New Year's Eve, Tahoe time. */
export const christmas2026: SeasonalTheme = {
  id: "christmas-2026",
  name: "christmas",
  startsOn: "2026-11-27",
  endsOn: "2026-12-31",
  timeZone: "America/Los_Angeles",
  icon: "/seasonal/christmas-2026/icon.svg",
}

/** The season the site runs now. Set to null to retire the layer. */
export const activeSeason: SeasonalTheme | null = christmas2026

/** YYYY-MM-DD for `now` on the theme's local calendar. */
export function seasonLocalDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(now)
}

export function isSeasonInRange(theme: SeasonalTheme, now: Date): boolean {
  const today = seasonLocalDate(now, theme.timeZone)
  return /^\d{4}-\d{2}-\d{2}$/.test(today) && today >= theme.startsOn && today <= theme.endsOn
}

/** True when the head script switched the season on for this page. */
export function seasonIsOn(): boolean {
  if (!activeSeason || typeof document === "undefined") return false
  return document.documentElement.getAttribute(SEASON_ATTRIBUTE) === activeSeason.name
}

/** True when seasonal motion may play (set by the head script). */
export function seasonalMotionAllowed(): boolean {
  if (typeof document === "undefined") return false
  if (document.documentElement.getAttribute(SEASON_MOTION_ATTRIBUTE) !== "ok") return false
  try {
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  } catch {
    return false
  }
}

export function snowFlurryStorageKey(theme: SeasonalTheme): string {
  return `ob-season-snow:${theme.id}`
}

/**
 * The inline <head> script. It fails closed: any error leaves the site in
 * its normal design. The favicon swap re-applies if Next re-renders <head>.
 */
export function buildSeasonScript(theme: SeasonalTheme): string {
  const config = JSON.stringify({
    attribute: SEASON_ATTRIBUTE,
    motionAttribute: SEASON_MOTION_ATTRIBUTE,
    name: theme.name,
    startsOn: theme.startsOn,
    endsOn: theme.endsOn,
    timeZone: theme.timeZone,
    param: SEASON_QUERY_PARAM,
    optOutKey: SEASON_OPT_OUT_KEY,
    previewKey: SEASON_PREVIEW_KEY,
    icon: theme.icon,
  }).replace(/</g, "\\u003c")

  return `(function(c){try{
var d=document.documentElement;
function area(n){try{return window[n]||null}catch(e){return null}}
function get(s,k){try{return s?s.getItem(k):null}catch(e){return null}}
function put(s,k,v){try{if(s){if(v===null)s.removeItem(k);else s.setItem(k,v)}}catch(e){}}
var ls=area("localStorage"),ss=area("sessionStorage"),q=null;
try{q=new URLSearchParams(window.location.search).get(c.param)}catch(e){}
if(q==="off"){put(ls,c.optOutKey,"off");put(ss,c.previewKey,null)}
else if(q===c.name){put(ls,c.optOutKey,null);put(ss,c.previewKey,"1")}
else if(q==="auto"){put(ls,c.optOutKey,null);put(ss,c.previewKey,null)}
if(q==="off"||get(ls,c.optOutKey)==="off")return;
var on=q===c.name||get(ss,c.previewKey)==="1";
if(!on){var t=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:c.timeZone}).format(new Date());
on=/^\\d{4}-\\d{2}-\\d{2}$/.test(t)&&t>=c.startsOn&&t<=c.endsOn}
if(!on)return;
var m=false;try{m=window.matchMedia("(prefers-reduced-motion: no-preference)").matches;var n=navigator.connection;if(n&&n.saveData)m=false}catch(e){m=false}
d.setAttribute(c.attribute,c.name);if(m)d.setAttribute(c.motionAttribute,"ok");
try{new MutationObserver(function(){if(d.getAttribute(c.attribute)!==c.name)d.setAttribute(c.attribute,c.name)}).observe(d,{attributes:true,attributeFilter:[c.attribute]})}catch(e){}
function icons(){var l=document.querySelectorAll('link[rel~="icon"]');for(var i=0;i<l.length;i++){if(l[i].getAttribute("href")!==c.icon){l[i].setAttribute("href",c.icon);l[i].setAttribute("type","image/svg+xml");l[i].removeAttribute("sizes")}}}
icons();try{new MutationObserver(icons).observe(document.head,{childList:true})}catch(e){}
}catch(e){}})(${config});`
}
