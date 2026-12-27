import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { hasLocation } from '../../utils/donations'
import './DonationsMap.css'

// Colombo, used until there is at least one pinned listing to fit to
const DEFAULT_CENTER = [6.927, 79.861]

function FitToPins({ points }) {
  const map = useMap()
  const key = points.map((p) => p.join(',')).join('|')
  useEffect(() => {
    if (!points.length) return
    if (points.length === 1) {
      map.setView(points[0], 14)
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 })
    }
    // key captures the points' contents; the array itself is new on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key])
  return null
}

function FlyToActive({ donation }) {
  const map = useMap()
  useEffect(() => {
    if (donation && hasLocation(donation)) {
      map.panTo([donation.location.lat, donation.location.lng])
    }
  }, [map, donation])
  return null
}

export default function DonationsMap({ donations, activeId, onSelect }) {
  const pinned = donations.filter(hasLocation)
  const points = pinned.map((d) => [d.location.lat, d.location.lng])
  const active = pinned.find((d) => d._id === activeId)

  return (
    <div className="donations-map">
      <MapContainer center={DEFAULT_CENTER} zoom={11} scrollWheelZoom={false} className="donations-map__canvas">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitToPins points={points} />
        <FlyToActive donation={active} />
        {pinned.map((donation) => {
          const isActive = donation._id === activeId
          return (
            <CircleMarker
              key={`${donation._id}-${isActive}`}
              center={[donation.location.lat, donation.location.lng]}
              radius={isActive ? 11 : 8}
              pathOptions={{
                color: '#fff',
                weight: 2,
                fillColor: isActive ? '#2f4a2f' : '#46653f',
                fillOpacity: isActive ? 1 : 0.85,
              }}
              eventHandlers={{ click: () => onSelect(donation._id) }}
            >
              <Tooltip direction="top" offset={[0, -8]}>
                <strong>{donation.foodName}</strong>
                <br />
                {donation.remainingQuantity} {donation.unit} left
              </Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
      <p className="donations-map__note">
        {pinned.length === donations.length
          ? `${pinned.length} listing${pinned.length === 1 ? '' : 's'} on the map`
          : `${pinned.length} of ${donations.length} listings on the map. The rest have addresses we couldn’t place.`}
      </p>
    </div>
  )
}
