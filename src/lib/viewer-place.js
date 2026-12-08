import { useEffect, useState } from "react"
import { viewerCity, viewerPlace } from "./time"

/*
  The viewer's own city.

  The browser only knows a time zone, and a zone is named after one city:
  everyone in Germany is "Berlin", everyone in India "Kolkata". The site's own
  edge function (netlify/edge-functions/geo.js) knows the city the request
  came from, so that is asked once per visit and used when it fits.

  It fits only if that city keeps the same time as this device right now.
  Someone on a VPN, or travelling with their clock left at home, keeps the
  zone's city: "Your time in ..." must name a place that has that time.
  Where the function is not there (local development, another host) or the
  answer is empty, the zone's city stands.
*/
const cacheKey = "teamline-place"
const listeners = new Set()
let found = readCache()
let asked = false

function readCache() {
  try {
    const value = JSON.parse(sessionStorage.getItem(cacheKey))
    return value && typeof value.city === "string" ? value : null
  } catch (e) {
    return null
  }
}

// Whether a time zone shows the same date and time as this device right now.
function keepsOurTime(timeZone) {
  try {
    const options = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }
    const now = new Date()
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(now) === new Intl.DateTimeFormat("en-GB", options).format(now)
  } catch (e) {
    return false
  }
}

function ask() {
  if (asked || found || typeof fetch !== "function" || /jsdom/.test(navigator.userAgent)) return
  asked = true
  fetch("/api/geo", { headers: { Accept: "application/json" } })
    .then((response) =>
      response.ok && (response.headers.get("content-type") || "").includes("json") ? response.json() : null
    )
    .then((data) => {
      if (!data || typeof data.city !== "string" || !data.city.trim() || !keepsOurTime(data.timezone)) return
      const located = Number.isFinite(data.longitude) && Number.isFinite(data.latitude)
      found = { city: data.city.trim().slice(0, 40), coordinates: located ? [data.longitude, data.latitude] : null }
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(found))
      } catch (e) {
        // Not remembered; asked again on the next page load.
      }
      listeners.forEach((listener) => listener(found))
    })
    .catch(() => {})
}

// `place` always has something to say ("your time zone" at worst); `city` is
// "" when the zone is not a place; `coordinates` are [longitude, latitude] or
// null when only the zone is known.
export function useViewerPlace() {
  const [value, setValue] = useState(found)
  useEffect(() => {
    listeners.add(setValue)
    setValue(found)
    ask()
    return () => listeners.delete(setValue)
  }, [])
  return value
    ? { place: value.city, city: value.city, coordinates: value.coordinates }
    : { place: viewerPlace(), city: viewerCity(), coordinates: null }
}
