// Where the visitor is, as Netlify's edge already knows it from the request:
// city, coordinates and time zone. Served from this site, so the app needs no
// third-party lookup and the visitor's address goes nowhere new. Nothing is
// stored or logged here.
export default (request, context) => {
  const geo = context.geo || {}
  return new Response(
    JSON.stringify({
      city: geo.city || "",
      latitude: typeof geo.latitude === "number" ? geo.latitude : null,
      longitude: typeof geo.longitude === "number" ? geo.longitude : null,
      timezone: geo.timezone || "",
    }),
    { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" } }
  )
}

export const config = { path: "/api/geo" }
