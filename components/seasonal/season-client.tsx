"use client"

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react"
import { activeSeason, seasonalMotionAllowed, seasonIsOn, snowFlurryStorageKey } from "@/lib/seasonal"

/*
 * Client pieces of the seasonal layer (see lib/seasonal.ts and the
 * "Seasonal layer" block in app/globals.css). They render nothing visible
 * out of season, and never animate for reduced-motion or Save-Data visitors.
 */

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

const FLURRY_MS = 4_800

// One flurry over the hero's night sky: crystals and soft flakes on
// staggered columns. Every flake (delay + duration) lands within 5s
// (WCAG 2.2.2). `left` is a percentage of the hero's width.
const flakes = [
  { left: 3, size: 12, duration: 3.8, delay: 0, crystal: true },
  { left: 9, size: 5, duration: 3.3, delay: 0.5, crystal: false },
  { left: 15, size: 8, duration: 4.0, delay: 0.2, crystal: false },
  { left: 22, size: 14, duration: 4.1, delay: 0.6, crystal: true },
  { left: 28, size: 6, duration: 3.4, delay: 0.1, crystal: false },
  { left: 35, size: 10, duration: 3.9, delay: 0.9, crystal: true },
  { left: 41, size: 5, duration: 3.2, delay: 0.4, crystal: false },
  { left: 47, size: 9, duration: 4.2, delay: 0.25, crystal: false },
  { left: 53, size: 16, duration: 4.0, delay: 0.7, crystal: true },
  { left: 59, size: 6, duration: 3.5, delay: 0.15, crystal: false },
  { left: 65, size: 11, duration: 3.7, delay: 0.55, crystal: true },
  { left: 71, size: 7, duration: 3.6, delay: 1.0, crystal: false },
  { left: 77, size: 13, duration: 3.9, delay: 0.35, crystal: true },
  { left: 83, size: 5, duration: 3.3, delay: 0.8, crystal: false },
  { left: 89, size: 10, duration: 4.0, delay: 0.05, crystal: true },
  { left: 95, size: 7, duration: 3.5, delay: 0.65, crystal: false },
  { left: 18, size: 7, duration: 3.4, delay: 1.2, crystal: false },
  { left: 62, size: 9, duration: 3.5, delay: 1.25, crystal: true },
  { left: 86, size: 6, duration: 3.3, delay: 1.3, crystal: false },
] as const

/**
 * A single snow flurry over the hero. Plays once per session, only in
 * season, and only when motion is allowed. It must sit inside a positioned,
 * overflow-hidden parent, behind the hero content.
 */
export function SnowFlurry({ className = "absolute inset-0" }: { readonly className?: string }) {
  const layerRef = useRef<HTMLDivElement>(null)
  const [snowing, setSnowing] = useState(false)

  useEffect(() => {
    const layer = layerRef.current
    if (!layer || !activeSeason || !seasonIsOn() || !seasonalMotionAllowed()) return
    const key = snowFlurryStorageKey(activeSeason)
    let session: Storage | null = null
    try {
      session = window.sessionStorage
      if (session.getItem(key) === "1") return
      session.setItem(key, "1")
    } catch {
      // Storage blocked: still snow once for this page view.
    }
    // Start on the next frame so the flakes' first keyframe paints cleanly.
    const frame = window.requestAnimationFrame(() => setSnowing(true))
    const timer = window.setTimeout(() => setSnowing(false), FLURRY_MS + 300)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <div ref={layerRef} aria-hidden="true" className={`ob-season-only pointer-events-none overflow-hidden ${className}`}>
      {snowing
        ? flakes.map((flake, index) => (
            <span
              key={index}
              className="ob-flake"
              style={
                {
                  left: `${flake.left}%`,
                  "--size": `${flake.size}px`,
                  "--duration": `${flake.duration}s`,
                  "--delay": `${flake.delay}s`,
                } as CSSProperties
              }
            >
              <span className={flake.crystal ? "ob-flake-crystal" : "ob-flake-dot"} />
            </span>
          ))
        : null}
    </div>
  )
}
