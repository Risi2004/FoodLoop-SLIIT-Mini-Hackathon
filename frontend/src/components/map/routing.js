export const DEMO_POINTS = {
  driver: { lat: 7.084, lng: 80.01, label: 'Driver' },
  pickup: { lat: 7.091, lng: 80.002, label: 'Pickup' },
  dropoff: { lat: 7.075, lng: 80.02, label: 'Drop-off' },
}

export async function fetchOsrmRoute(points) {
  if (!points || points.length < 2) return null

  const coords = points.map((p) => `${p.lng},${p.lat}`).join(';')
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`

  const response = await fetch(url)
  if (!response.ok) return null

  const data = await response.json()
  const geometry = data?.routes?.[0]?.geometry?.coordinates
  if (!geometry?.length) return null

  return geometry.map(([lng, lat]) => [lat, lng])
}
