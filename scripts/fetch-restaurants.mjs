// One-off: fetch restaurants, cafes and bars near the office from OpenStreetMap
// (Overpass API) and write src/data/restaurants.json. Data © OpenStreetMap
// contributors, available under the Open Database License (ODbL).
//
//   node scripts/fetch-restaurants.mjs
//
// The result is committed so the app and its tests stay deterministic.
import { writeFile } from 'node:fs/promises'

const OFFICE = { lat: 43.6655646, lon: -70.2515783 }
const RADIUS_METERS = 1609
const LIMIT = 15
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
const ATTEMPTS = 4

const query = `
[out:json][timeout:60];
nwr(around:${RADIUS_METERS},${OFFICE.lat},${OFFICE.lon})[amenity~"^(restaurant|cafe|bar)$"][name];
out center tags;
`

// The public Overpass server is busy at times; wait and try again.
async function overpass() {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'lunch-near-the-office-sample' },
      body: new URLSearchParams({ data: query }),
    })
    if (response.ok) return response.json()
    console.warn(`Overpass answered ${response.status} (attempt ${attempt} of ${ATTEMPTS})`)
    await new Promise((resolve) => setTimeout(resolve, attempt * 5000))
  }
  throw new Error('Overpass did not answer; try again later')
}

const { elements } = await overpass()

function distanceMeters(a, b) {
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

function address(tags) {
  const number = tags['addr:housenumber']?.replaceAll(';', '/')
  const street = [number, tags['addr:street']].filter(Boolean).join(' ')
  return street || undefined
}

const places = elements
  .map((el) => {
    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    const { tags } = el
    return {
      osmId: `${el.type}/${el.id}`,
      name: tags.name,
      amenity: tags.amenity,
      cuisine: tags.cuisine?.replaceAll('_', ' ').replaceAll(';', ', '),
      lat: Number(lat.toFixed(7)),
      lon: Number(lon.toFixed(7)),
      address: address(tags),
    }
  })
  .filter((p) => p.address)
  .sort((a, b) => distanceMeters(OFFICE, a) - distanceMeters(OFFICE, b) || a.osmId.localeCompare(b.osmId))
  .slice(0, LIMIT)
  .sort((a, b) => a.name.localeCompare(b.name))

await writeFile(new URL('../src/data/restaurants.json', import.meta.url), `${JSON.stringify(places, null, 2)}\n`)
console.log(`Wrote ${places.length} places`)
