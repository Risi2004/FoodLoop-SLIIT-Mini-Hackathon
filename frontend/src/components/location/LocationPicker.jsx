import { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'
import { AlertTriangle, LocateFixed, Search } from 'lucide-react'
import { addressAt, searchAddresses } from '../../api/geo'
import { currentPosition, isPoint } from '../../utils/geo'
import './LocationPicker.css'

const pinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})

// Colombo, until there is a pin
const DEFAULT_CENTER = { lat: 6.9271, lng: 79.8612 }
// Laptop and wi-fi "locations" are often hundreds of metres out
const ROUGH_ACCURACY_M = 100

function ClickToPlace({ onPlace }) {
  useMapEvents({ click: (event) => onPlace({ lat: event.latlng.lat, lng: event.latlng.lng }) })
  return null
}

function FollowPin({ point }) {
  const map = useMap()
  useEffect(() => {
    if (point) map.setView([point.lat, point.lng], Math.max(map.getZoom(), 16))
  }, [map, point])
  return null
}

/**
 * Pick an exact spot: use the phone's location, search an address, click the
 * map or drag the pin. `onChange(point)` gets { lat, lng }; `onAddress(text)`
 * gets a readable address for the new spot, for filling an address box.
 */
export default function LocationPicker({ value, onChange, onAddress, label = 'Exact location' }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  // Where the map last moved to on purpose (search, GPS); drags don't recentre it
  const [focus, setFocus] = useState(isPoint(value) ? value : null)
  const searchTimer = useRef(null)

  async function place(point, { recentre = false, describe = true } = {}) {
    onChange(point)
    if (recentre) setFocus(point)
    if (describe && onAddress) {
      try {
        const { address } = await addressAt(point)
        if (address) onAddress(address)
      } catch {
        /* the pin is what matters; the address box can be typed */
      }
    }
  }

  async function useMyLocation() {
    setBusy('gps')
    setNote('')
    const here = await currentPosition({ timeout: 10000, maximumAge: 0, giveUpAfter: 60000 })
    setBusy('')
    if (!here) {
      setNote('We couldn’t get your location. Allow location in your browser, or search instead.')
      return
    }
    if (here.accuracy > ROUGH_ACCURACY_M) {
      setNote(
        `Your device only knows your location to about ${here.accuracy} m, so check the pin and drag it to the exact spot.`
      )
    }
    place({ lat: here.lat, lng: here.lng }, { recentre: true })
  }

  function handleSearch(text) {
    setQuery(text)
    clearTimeout(searchTimer.current)
    if (text.trim().length < 3) {
      setResults([])
      return
    }
    searchTimer.current = setTimeout(async () => {
      setBusy('search')
      try {
        setResults(await searchAddresses(text))
      } catch {
        setResults([])
      } finally {
        setBusy('')
      }
    }, 450)
  }

  useEffect(() => () => clearTimeout(searchTimer.current), [])

  const pin = isPoint(value) ? value : null
  const start = pin || focus || DEFAULT_CENTER

  return (
    <div className="location-picker">
      <div className="location-picker__bar">
        <span className="ui-label">{label}</span>
        <button
          type="button"
          className="ui-btn ui-btn--outline ui-btn--sm"
          onClick={useMyLocation}
          disabled={busy === 'gps'}
        >
          <LocateFixed size={15} strokeWidth={1.8} />
          {busy === 'gps' ? 'Locating…' : 'Use my current location'}
        </button>
      </div>

      <div className="location-picker__search">
        <Search size={15} strokeWidth={1.8} aria-hidden="true" />
        <input
          className="ui-input"
          type="search"
          value={query}
          onChange={(event) => handleSearch(event.target.value)}
          placeholder="Or search for a street or place"
          aria-label="Search for a place"
        />
        {results.length > 0 && (
          <ul className="location-picker__results" role="listbox">
            {results.map((row) => (
              <li key={`${row.lat},${row.lng}`}>
                <button
                  type="button"
                  onClick={() => {
                    setResults([])
                    setQuery(row.label)
                    place({ lat: row.lat, lng: row.lng }, { recentre: true, describe: false })
                    onAddress?.(row.label)
                  }}
                >
                  {row.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="location-picker__map">
        <MapContainer center={[start.lat, start.lng]} zoom={pin ? 16 : 12} scrollWheelZoom className="location-picker__canvas">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPlace onPlace={(point) => place(point)} />
          <FollowPin point={focus} />
          {pin && (
            <Marker
              position={[pin.lat, pin.lng]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const { lat, lng } = event.target.getLatLng()
                  place({ lat, lng })
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <p className={`ui-hint${note ? ' location-picker__note' : ''}`}>
        {note ? (
          <>
            <AlertTriangle size={14} strokeWidth={1.8} aria-hidden="true" />
            {note}
          </>
        ) : pin ? (
          'Drag the pin, or click the map, to fine-tune it. Drivers navigate to this exact spot.'
        ) : (
          'Use your location, search, or click the map to drop a pin.'
        )}
      </p>
    </div>
  )
}
