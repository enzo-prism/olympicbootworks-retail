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

/** advent (Nov 27 to Dec 23), eve (Dec 24 to 25) or newyear (Dec 26 to 31). */
export const SEASON_PHASE_ATTRIBUTE = "data-ob-phase"
/** day, dusk (30 minutes either side of Tahoe sunset) or night. */
export const SEASON_DAYPART_ATTRIBUTE = "data-ob-daypart"
/** Set when the visitor paused the looping decorations (snow, twinkling lights). */
export const SEASON_PAUSED_ATTRIBUTE = "data-ob-paused"
/** localStorage: "1" keeps the looping decorations paused in this browser. */
export const SEASON_PAUSED_KEY = "ob-season-paused"
/** Review-only previews, honoured only while the season is on: `?phase=eve`, `?daypart=night`. */
export const SEASON_PHASE_PARAM = "phase"
export const SEASON_DAYPART_PARAM = "daypart"
/** How often an open tab re-checks the daypart and phase. */
export const SEASON_TICK_MS = 10 * 60 * 1000

export type SeasonPhase = "advent" | "eve" | "newyear"
export type SeasonDaypart = "day" | "dusk" | "night"
export const SEASON_PHASES: readonly SeasonPhase[] = ["advent", "eve", "newyear"]
export const SEASON_DAYPARTS: readonly SeasonDaypart[] = ["day", "dusk", "night"]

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
  /** First local day (MM-DD) of the eve and New Year phases. */
  readonly eveFrom: string
  readonly newYearFrom: string
  /**
   * Local sunset ("HH:MM") from each MM-DD onwards, for the shops' town. Dusk
   * runs `duskMinutes` either side of it; night runs until `sunrise`.
   */
  readonly sunsets: readonly (readonly [string, string])[]
  readonly sunrise: string
  readonly duskMinutes: number
}

/** Christmas: the day after Thanksgiving through New Year's Eve, Tahoe time. */
export const christmas2026: SeasonalTheme = {
  id: "christmas-2026",
  name: "christmas",
  startsOn: "2026-11-27",
  endsOn: "2026-12-31",
  timeZone: "America/Los_Angeles",
  icon: "/seasonal/christmas-2026/icon.svg",
  eveFrom: "12-24",
  newYearFrom: "12-26",
  // Olympic Valley and South Lake Tahoe, about 16:35 through December.
  sunsets: [
    ["11-27", "16:37"],
    ["12-01", "16:34"],
    ["12-08", "16:33"],
    ["12-15", "16:35"],
    ["12-22", "16:38"],
    ["12-29", "16:42"],
  ],
  sunrise: "07:05",
  duskMinutes: 30,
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

/** Minutes after local midnight for `now` in `timeZone`. */
export function seasonLocalMinutes(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(now)
  const hour = Number(parts.find((p) => p.type === "hour")?.value)
  const minute = Number(parts.find((p) => p.type === "minute")?.value)
  return (hour % 24) * 60 + minute
}

function clockMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

/** advent, eve or newyear for `now` on the theme's local calendar. */
export function seasonPhase(theme: SeasonalTheme, now: Date): SeasonPhase {
  const monthDay = seasonLocalDate(now, theme.timeZone).slice(5)
  if (monthDay >= theme.newYearFrom) return "newyear"
  if (monthDay >= theme.eveFrom) return "eve"
  return "advent"
}

/** Local sunset in minutes after midnight for the week `now` falls in. */
export function seasonSunsetMinutes(theme: SeasonalTheme, now: Date): number {
  const monthDay = seasonLocalDate(now, theme.timeZone).slice(5)
  let sunset = theme.sunsets[0][1]
  for (const [from, time] of theme.sunsets) if (monthDay >= from) sunset = time
  return clockMinutes(sunset)
}

/** day, dusk or night for `now` at the shops. */
export function seasonDaypart(theme: SeasonalTheme, now: Date): SeasonDaypart {
  const minutes = seasonLocalMinutes(now, theme.timeZone)
  const sunset = seasonSunsetMinutes(theme, now)
  if (minutes >= sunset - theme.duskMinutes && minutes < sunset + theme.duskMinutes) return "dusk"
  if (minutes >= sunset + theme.duskMinutes || minutes < clockMinutes(theme.sunrise)) return "night"
  return "day"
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

/** True when the visitor paused the looping decorations. */
export function seasonPaused(): boolean {
  if (typeof document === "undefined") return false
  return document.documentElement.hasAttribute(SEASON_PAUSED_ATTRIBUTE)
}

/** sessionStorage key: the Christmas Eve moment plays once per session. */
export function eveMomentStorageKey(theme: SeasonalTheme): string {
  return `ob-season-eve:${theme.id}`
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
    phaseAttribute: SEASON_PHASE_ATTRIBUTE,
    daypartAttribute: SEASON_DAYPART_ATTRIBUTE,
    pausedAttribute: SEASON_PAUSED_ATTRIBUTE,
    pausedKey: SEASON_PAUSED_KEY,
    phaseParam: SEASON_PHASE_PARAM,
    daypartParam: SEASON_DAYPART_PARAM,
    phases: SEASON_PHASES,
    dayparts: SEASON_DAYPARTS,
    eveFrom: theme.eveFrom,
    newYearFrom: theme.newYearFrom,
    sunsets: theme.sunsets,
    sunrise: theme.sunrise,
    dusk: theme.duskMinutes,
    tick: SEASON_TICK_MS,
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
if(get(ls,c.pausedKey)==="1")d.setAttribute(c.pausedAttribute,"true");
var pp=null,pd=null;try{var u=new URLSearchParams(window.location.search);pp=u.get(c.phaseParam);pd=u.get(c.daypartParam)}catch(e){}
function mins(h){var p=h.split(":");return +p[0]*60+ +p[1]}
function arc(){try{var now=new Date(),md=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:c.timeZone}).format(now).slice(5);
var ph=md>=c.newYearFrom?"newyear":md>=c.eveFrom?"eve":"advent";if(c.phases.indexOf(pp)>-1)ph=pp;
var hm=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:c.timeZone}).format(now);
var t=mins(hm)%1440,ss=c.sunsets[0][1];for(var i=0;i<c.sunsets.length;i++)if(md>=c.sunsets[i][0])ss=c.sunsets[i][1];ss=mins(ss);
var dp=t>=ss-c.dusk&&t<ss+c.dusk?"dusk":t>=ss+c.dusk||t<mins(c.sunrise)?"night":"day";if(c.dayparts.indexOf(pd)>-1)dp=pd;
d.setAttribute(c.phaseAttribute,ph);d.setAttribute(c.daypartAttribute,dp)}catch(e){}}
arc();try{setInterval(arc,c.tick)}catch(e){}
try{new MutationObserver(function(){if(d.getAttribute(c.attribute)!==c.name)d.setAttribute(c.attribute,c.name)}).observe(d,{attributes:true,attributeFilter:[c.attribute]})}catch(e){}
function icons(){var l=document.querySelectorAll('link[rel~="icon"]');for(var i=0;i<l.length;i++){if(l[i].getAttribute("href")!==c.icon){l[i].setAttribute("href",c.icon);l[i].setAttribute("type","image/svg+xml");l[i].removeAttribute("sizes")}}}
icons();try{new MutationObserver(icons).observe(document.head,{childList:true})}catch(e){}
}catch(e){}})(${config});`
}
