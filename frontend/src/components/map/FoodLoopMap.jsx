import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'
import { DEMO_POINTS, fetchOsrmRoute } from './routing'
import './FoodLoopMap.css'

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})
L.Marker.prototype.options.icon = DefaultIcon

const driverIcon = L.divIcon({
  className: 'fl-map__driver-icon',
  html: `<div class="fl-map__driver-pin" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="18" height="18"><path fill="#fff" d="M5 16a2 2 0 1 0 2 2 2 2 0 0 0-2-2Zm10 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2ZM4 9h9l1.5 3H19v4h-1.1a3 3 0 0 0-5.8 0H9.9a3 3 0 0 0-5.8 0H3v-2.5A4.5 4.5 0 0 1 4 9Z"/></svg>
  </div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})

// A single point (or two points at the same place) would otherwise zoom right in
const MAX_FIT_ZOOM = 15

function FitBounds({ points, routePositions, followPoint, followOnly }) {
  const map = useMap()

  useEffect(() => {
    if (followOnly && followPoint) {
      map.panTo([followPoint.lat, followPoint.lng], { animate: true })
      return
    }

    const coords = (
      routePositions?.length ? routePositions : points.map((p) => [p.lat, p.lng])
    ).filter(Boolean)
    if (!coords.length) return
    map.fitBounds(coords, { padding: [36, 36], maxZoom: MAX_FIT_ZOOM })
  }, [map, points, routePositions, followPoint, followOnly])

  return null
}

function iconForPoint(point) {
  if ((point.label || '').toLowerCase().includes('driver')) {
    return driverIcon
  }
  return DefaultIcon
}

export default function FoodLoopMap({
  center = DEMO_POINTS.driver,
  zoom = 13,
  points = [DEMO_POINTS.pickup, DEMO_POINTS.driver, DEMO_POINTS.dropoff],
  showRoute = true,
  followDriver = false,
  mapId = 'foodloop-map',
  // Optional [{ lat, lng }, …] the route should join. Without it the route
  // runs pickup -> drop-off, ignoring the driver.
  routeStops = null,
}) {
  const safePoints = useMemo(
    () =>
      (points || []).filter(
        (point) =>
          point &&
          typeof point.lat === 'number' &&
          typeof point.lng === 'number' &&
          !Number.isNaN(point.lat) &&
          !Number.isNaN(point.lng)
      ),
    [points]
  )

  const driverPoint = useMemo(
    () =>
      safePoints.find((p) => (p.label || '').toLowerCase().includes('driver')) ||
      null,
    [safePoints]
  )

  // The route depends only on the stops, not the moving driver, so key it by
  // their coordinates: a new driver position doesn't refetch the route.
  const routeKey = useMemo(() => {
    if (routeStops?.length >= 2) {
      return routeStops.map((p) => `${p.lat},${p.lng}`).join(';')
    }
    const pickup = safePoints.find((p) => (p.label || '').toLowerCase().includes('pickup'))
    const dropoff = safePoints.find((p) =>
      (p.label || '').toLowerCase().includes('drop')
    )
    const stops =
      pickup && dropoff
        ? [pickup, dropoff]
        : safePoints.filter((p) => !(p.label || '').toLowerCase().includes('driver'))
    return stops.map((p) => `${p.lat},${p.lng}`).join(';')
  }, [safePoints, routeStops])

  const fallbackRoute = useMemo(
    () => (routeKey ? routeKey.split(';').map((pair) => pair.split(',').map(Number)) : []),
    [routeKey]
  )

  // Road route from OSRM, remembered with the stops it was fetched for.
  const [roadRoute, setRoadRoute] = useState({ key: null, positions: null })
  const routePositions =
    roadRoute.key === routeKey && roadRoute.positions ? roadRoute.positions : fallbackRoute

  // Which map has done its first fit; a new mapId starts over.
  const [fittedFor, setFittedFor] = useState(null)
  const fittedOnce = fittedFor === mapId

  useEffect(() => {
    if (!showRoute || fallbackRoute.length < 2) return undefined

    let active = true
    const stops = fallbackRoute.map(([lat, lng]) => ({ lat, lng }))
    fetchOsrmRoute(stops)
      .then((positions) => {
        if (active && positions?.length) setRoadRoute({ key: routeKey, positions })
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [routeKey, showRoute, fallbackRoute])

  const mapCenter = center || driverPoint || safePoints[0] || DEMO_POINTS.driver

  return (
    <div className="fl-map">
      <MapContainer
        key={mapId}
        center={[mapCenter.lat, mapCenter.lng]}
        zoom={zoom}
        scrollWheelZoom
        className="fl-map__canvas"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBounds
          points={safePoints}
          routePositions={routePositions}
          followPoint={driverPoint}
          followOnly={followDriver && fittedOnce}
        />

        {!fittedOnce && (
          <InitialFitDone
            onDone={() => setFittedFor(mapId)}
            points={safePoints}
            routePositions={routePositions}
          />
        )}

        {showRoute && routePositions.length > 1 && (
          <Polyline
            positions={routePositions}
            pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.85 }}
          />
        )}

        {safePoints.map((point) => (
          <Marker
            key={`${point.label || 'point'}-${point.lat.toFixed(5)}-${point.lng.toFixed(5)}`}
            position={[point.lat, point.lng]}
            icon={iconForPoint(point)}
          >
            <Popup>{point.label || 'Location'}</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

function InitialFitDone({ onDone, points, routePositions }) {
  const map = useMap()
  useEffect(() => {
    const coords = (
      routePositions?.length ? routePositions : points.map((p) => [p.lat, p.lng])
    ).filter(Boolean)
    if (coords.length) {
      map.fitBounds(coords, { padding: [36, 36], maxZoom: MAX_FIT_ZOOM })
    }
    const timer = setTimeout(onDone, 400)
    return () => clearTimeout(timer)
  }, [map, onDone, points, routePositions])
  return null
}
