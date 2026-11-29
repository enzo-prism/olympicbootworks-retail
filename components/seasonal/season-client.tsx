"use client"

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react"
import {
  activeSeason,
  eveMomentStorageKey,
  SEASON_PAUSED_ATTRIBUTE,
  SEASON_PAUSED_KEY,
  SEASON_PHASE_ATTRIBUTE,
  seasonalMotionAllowed,
  seasonIsOn,
  seasonPaused,
} from "@/lib/seasonal"
import { readAnalyticsConsent } from "@/lib/consent"

/*
 * Client pieces of the seasonal layer (see lib/seasonal.ts and the
 * "Seasonal layer" block in app/globals.css). They render nothing visible
 * out of season, and never animate for reduced-motion or Save-Data visitors.
 *
 * Hero states live on <html> so the layers behind and in front of the hero
 * content can share them:
 * - data-ob-done: the one-off reveal has finished (or was skipped).
 * - data-ob-lodge="go" | "lit": the lodge lights ignite / are simply on.
 * - data-ob-eve="play": the Christmas Eve moment is playing (once a session).
 * - data-ob-offscreen: the hero is scrolled away, so its loops rest.
 */

const REVEAL_MS = 5_000
/** Longest the lodge reveal waits for the privacy prompt (PREMIUM-SPEC §5). */
const CONSENT_HOLD_MS = 8_000
const CONSENT_PROMPT_LABEL = "Analytics cookie preferences"

/**
 * Marks its box with `data-play` the first time it is mostly on screen, so
 * one-off seasonal CSS animations run where visitors can see them.
 */
export function SeasonPlay({
  children,
  className = "",
  threshold = 0.5,
}: {
  readonly children?: ReactNode
  readonly className?: string
  readonly threshold?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [play, setPlay] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node || !seasonIsOn() || !seasonalMotionAllowed()) return
    if (typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        setPlay(true)
      },
      { threshold },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [threshold])

  return (
    <div ref={ref} aria-hidden="true" className={className} data-play={play ? "true" : undefined}>
      {children}
    </div>
  )
}

/**
 * Tap reactions: a decoration marked `data-ob-tap` gets `data-ob-tapped`
 * for one run of its CSS reaction (a chair rocks, the stocking swings, the
 * 404 boot wobbles). Mounted once in the root layout; no sound.
 */
export function SeasonTap() {
  useEffect(() => {
    if (!seasonIsOn() || !seasonalMotionAllowed()) return
    const timers = new Map<Element, number>()
    const onTap = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target.closest("[data-ob-tap]") : null
      if (!target) return
      target.removeAttribute("data-ob-tapped")
      // Restart the reaction even mid-swing.
      void (target as HTMLElement).offsetWidth
      target.setAttribute("data-ob-tapped", "")
      window.clearTimeout(timers.get(target))
      timers.set(
        target,
        window.setTimeout(() => target.removeAttribute("data-ob-tapped"), 1_800),
      )
    }
    document.addEventListener("pointerdown", onTap, { passive: true })
    return () => {
      document.removeEventListener("pointerdown", onTap)
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])
  return null
}

// ---------------------------------------------------------------- snow
// Three depths of snow (PREMIUM-SPEC §4). Positions come from a fixed seed so
// server and client render the same markup. far: tiny and slow; mid; near: a
// larger soft-edged sprite (or crystal) that drifts more. 20 flakes in the
// sky layer (all a phone shows) plus 20 in front of the boot-wall photo on
// wide screens: 40 at most.
type Flake = {
  readonly x: number
  readonly size: number
  readonly dur: number
  readonly delay: number
  readonly sway: number
  readonly swayDur: number
  readonly opacity: number
  readonly depth: "far" | "mid" | "near"
  readonly crystal: boolean
}

function makeFlakes(seed: number, plan: readonly (readonly [Flake["depth"], number])[]): Flake[] {
  let state = seed
  const rnd = () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646
  const total = plan.reduce((sum, [, count]) => sum + count, 0)
  const flakes: Flake[] = []
  let index = 0
  for (const [depth, count] of plan) {
    for (let i = 0; i < count; i++, index++) {
      const base =
        depth === "far"
          ? { size: 2 + rnd() * 1.4, dur: 15 + rnd() * 5, sway: 5 + rnd() * 5, opacity: 0.45 + rnd() * 0.2 }
          : depth === "mid"
            ? { size: 3.6 + rnd() * 1.8, dur: 10 + rnd() * 3, sway: 9 + rnd() * 7, opacity: 0.7 + rnd() * 0.15 }
            : { size: 9 + rnd() * 6, dur: 6.5 + rnd() * 2, sway: 14 + rnd() * 9, opacity: 0.8 + rnd() * 0.15 }
      // Spread lanes evenly, then shuffle them so depths interleave.
      const lane = ((index * 7 + 3) % total) / total
      flakes.push({
        ...base,
        x: Math.round((lane + rnd() * (0.8 / total)) * 1000) / 10,
        delay: -Math.round(rnd() * base.dur * 10) / 10,
        swayDur: 2.6 + rnd() * 1.8,
        depth,
        crystal: depth === "near" && i % 2 === 0,
      })
    }
  }
  return flakes
}

const skyFlakes = makeFlakes(4021, [
  ["far", 9],
  ["mid", 7],
  ["near", 4],
])
const frontFlakes = makeFlakes(911, [
  ["mid", 12],
  ["near", 8],
])

function Snow({ flakes, className }: { readonly flakes: readonly Flake[]; readonly className: string }) {
  return (
    <div aria-hidden="true" className={`ob-snow pointer-events-none ${className}`}>
      {flakes.map((flake, index) => (
        <span
          key={index}
          className={`ob-flake ob-flake-${flake.depth}`}
          style={
            {
              left: `${flake.x}%`,
              "--s": `${flake.size.toFixed(1)}px`,
              "--d": `${flake.dur.toFixed(1)}s`,
              "--dl": `${flake.delay}s`,
              "--w": `${flake.sway.toFixed(1)}px`,
              "--wd": `${flake.swayDur.toFixed(1)}s`,
              "--o": flake.opacity.toFixed(2),
            } as CSSProperties
          }
        >
          <i className={flake.crystal ? "ob-flake-crystal" : undefined} />
        </span>
      ))}
    </div>
  )
}

/**
 * Behind the hero content: the dusk glow, stars (dusk and night), far snow,
 * and the ridge with its lodge. Place it before the hero's content.
 */
export function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="ob-season-only ob-backdrop pointer-events-none absolute inset-0">
      <span className="ob-dusk" />
      <span className="ob-stars">
        <span className="ob-stars-a" />
        <span className="ob-stars-b" />
      </span>
      <Snow flakes={skyFlakes} className="ob-snow-sky" />
      <div className="ob-ridge">
        <span className="ob-ridge-base" />
        <span className="ob-ridge-lights">
          <span className="ob-ridge-glow" />
        </span>
      </div>
    </div>
  )
}

/** Settled snow on the boot-wall photo's top edge (static). */
export function PhotoSnowCap() {
  return <span aria-hidden="true" className="ob-season-only ob-snowcap pointer-events-none" />
}

/** The bulbs' coloured light pooling on the photo; place inside its clipped frame. */
export function PhotoLightPool() {
  return <span aria-hidden="true" className="ob-season-only ob-photo-pool pointer-events-none" />
}

/** Mid and near snow falling in front of the boot-wall photo (wide screens). */
export function PhotoSnow() {
  return (
    <div aria-hidden="true" className="ob-season-only ob-front-snow pointer-events-none">
      <div className="hidden h-full lg:block">
        <Snow flakes={frontFlakes} className="ob-snow-front" />
      </div>
    </div>
  )
}

const newYearSparkles: CSSProperties[] = [
  { left: "57%", top: "4%", width: 14 },
  { left: "70%", top: "1.5%", width: 9 },
  { left: "79%", top: "6%", width: 12 },
  { left: "89%", top: "2%", width: 16 },
  { left: "96%", top: "8%", width: 10 },
  { left: "64%", top: "9%", width: 8 },
  { left: "84%", top: "11%", width: 9 },
  { left: "51%", top: "1%", width: 11 },
]

/**
 * In front of the hero content: the chairlift strung with lights, the Eve
 * sleigh and the New Year sparkles. It also runs the hero's one-off reveal.
 * The chairs ride in from the right edge above the photo and rest clear of
 * the copy at every width, so they never cross text or controls.
 */
export function HeroLift() {
  const sceneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !activeSeason || !seasonIsOn()) return
    const root = document.documentElement
    const motion = seasonalMotionAllowed() && !seasonPaused()
    const fresh = motion && !root.hasAttribute("data-ob-done")
    const timers: number[] = []
    const cleanups: (() => void)[] = []

    // One-off reveal: the chairs glide in and the bulbs come on, within 5s.
    if (fresh) timers.push(window.setTimeout(() => root.setAttribute("data-ob-done", ""), REVEAL_MS))
    else root.setAttribute("data-ob-done", "")

    // Christmas Eve: a sleigh crosses and every bulb chases once a session.
    if (fresh && root.getAttribute(SEASON_PHASE_ATTRIBUTE) === "eve" && !root.hasAttribute("data-ob-eve")) {
      const key = eveMomentStorageKey(activeSeason)
      let seen = false
      try {
        seen = window.sessionStorage.getItem(key) === "1"
        window.sessionStorage.setItem(key, "1")
      } catch {
        // Storage blocked: play it for this page view.
      }
      if (!seen) root.setAttribute("data-ob-eve", "play")
    }

    // The lodge lights wait until the ridge is on screen and the privacy
    // prompt has been answered, or 8s at most. The lodge sits clear of the
    // prompt, so after the wait it lights up where visitors can see it.
    const hero = scene.parentElement
    if (!fresh || root.hasAttribute("data-ob-lodge")) {
      if (!root.hasAttribute("data-ob-lodge")) root.setAttribute("data-ob-lodge", "lit")
    } else {
      const started = Date.now()
      let ridgeSeen = false
      const pending = () => readAnalyticsConsent() === null
      const promptOpen = () => document.querySelector(`[aria-label="${CONSENT_PROMPT_LABEL}"]`) !== null
      const release = () => {
        if (root.hasAttribute("data-ob-lodge") || !ridgeSeen) return
        const waited = Date.now() - started
        // The prompt mounts just after hydration: give it a beat to appear.
        if (pending() && waited < 600) return
        if (!promptOpen() || waited >= CONSENT_HOLD_MS) root.setAttribute("data-ob-lodge", "go")
      }
      const poll = window.setInterval(() => {
        release()
        if (root.hasAttribute("data-ob-lodge")) window.clearInterval(poll)
      }, 250)
      cleanups.push(() => window.clearInterval(poll))
      const ridge = hero?.querySelector(".ob-ridge")
      if (ridge && typeof IntersectionObserver !== "undefined") {
        const io = new IntersectionObserver(
          ([entry]) => {
            if (!entry?.isIntersecting) return
            ridgeSeen = true
            release()
          },
          { threshold: 0.6 },
        )
        io.observe(ridge)
        cleanups.push(() => io.disconnect())
      } else {
        ridgeSeen = true
      }
    }

    // Rest the loops while the hero is scrolled away.
    if (hero && typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting) root.removeAttribute("data-ob-offscreen")
        else root.setAttribute("data-ob-offscreen", "")
      })
      io.observe(hero)
      cleanups.push(() => {
        io.disconnect()
        root.removeAttribute("data-ob-offscreen")
      })
    }

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      cleanups.forEach((cleanup) => cleanup())
    }
  }, [])

  return (
    <div ref={sceneRef} aria-hidden="true" className="ob-season-only ob-lift-scene pointer-events-none absolute inset-0">
      <span className="ob-sleigh-run">
        <span className="ob-sleigh" />
      </span>
      <span className="ob-ny">
        {newYearSparkles.map((style, index) => (
          <span
            key={index}
            className="ob-art ob-art-star ob-ny-spark absolute block"
            style={{ ...style, animationDelay: `${(index * 0.37).toFixed(2)}s` }}
          />
        ))}
      </span>
      <div className="ob-lift">
        <span className="ob-lift-cable" />
        <span className="ob-lift-lights">
          <span className="ob-lift-glow ob-glow-a" />
          <span className="ob-lift-glow ob-glow-b" />
          <span className="ob-lift-chase" />
        </span>
        <span className="ob-lift-run ob-run-b">
          <span className="ob-chair pointer-events-auto" data-ob-tap="">
            <span className="ob-chair-swing">
              <span className="ob-art ob-art-chair-tree" />
            </span>
          </span>
        </span>
        <span className="ob-lift-run ob-run-a">
          <span className="ob-chair pointer-events-auto" data-ob-tap="">
            <span className="ob-chair-swing">
              <span className="ob-art ob-art-chair-gift" />
            </span>
          </span>
        </span>
      </div>
    </div>
  )
}

/**
 * "Pause holiday animations": stops the looping snow and twinkling lights
 * (WCAG 2.2.2) and remembers the choice in this browser. Hidden, with nothing
 * looping, for reduced-motion and Save-Data visitors.
 */
export function SeasonPauseButton() {
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    setPaused(seasonPaused())
  }, [])

  const toggle = () => {
    const root = document.documentElement
    const next = !seasonPaused()
    root.setAttribute("data-ob-done", "")
    if (!root.hasAttribute("data-ob-lodge")) root.setAttribute("data-ob-lodge", "lit")
    if (next) root.setAttribute(SEASON_PAUSED_ATTRIBUTE, "true")
    else root.removeAttribute(SEASON_PAUSED_ATTRIBUTE)
    try {
      if (next) window.localStorage.setItem(SEASON_PAUSED_KEY, "1")
      else window.localStorage.removeItem(SEASON_PAUSED_KEY)
    } catch {
      // Storage blocked: the choice lasts for this page view.
    }
    setPaused(next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      aria-label="Pause holiday animations"
      title={paused ? "Play holiday animations" : "Pause holiday animations"}
      className="ob-season-only ob-pause"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="ob-pause-flake">
        <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
          <path d="M12 6 10 4.3M12 6l2-1.7M12 18l-2 1.7M12 18l2 1.7M6.8 9 4.2 9.5M6.8 9 6 6.5M17.2 15l2.6-.5M17.2 15l.8 2.5M6.8 15 6 17.5M6.8 15l-2.6-.5M17.2 9l.8-2.5M17.2 9l2.6.5" />
        </g>
      </svg>
      <span aria-hidden="true" className="ob-pause-badge">
        <svg viewBox="0 0 12 12">
          {paused ? (
            <path d="M4.2 3v6l4.8-3z" fill="currentColor" />
          ) : (
            <path d="M4.3 3.2v5.6M7.7 3.2v5.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          )}
        </svg>
      </span>
    </button>
  )
}
