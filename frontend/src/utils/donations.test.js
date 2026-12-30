import { describe, expect, it } from 'vitest'
import {
  claimedShare,
  distanceLabel,
  donationStatus,
  expiryLabel,
  hasLocation,
  pickupWindowLabel,
  remainingOf,
} from './donations'

// Local dates, so day boundaries match the user's own calendar
const at = (d, h = 12) => new Date(2026, 11, d, h).getTime()

describe('donationStatus', () => {
  it('treats a listing past its expiry as expired even if the server still says active', () => {
    expect(donationStatus({ status: 'active', expiryDate: at(1) }, at(2)).key).toBe('expired')
  })
  it('keeps fully claimed listings as fully claimed after expiry', () => {
    expect(donationStatus({ status: 'fulfilled', expiryDate: at(1) }, at(2)).key).toBe('fulfilled')
  })
  it('shows open listings, including ones with no expiry', () => {
    expect(donationStatus({ status: 'active', expiryDate: at(3) }, at(2))).toEqual({ key: 'active', label: 'Open', tone: 'green' })
    expect(donationStatus({}, at(2)).key).toBe('active')
  })
})

describe('quantities', () => {
  it('falls back to the total when nothing has been claimed yet', () => {
    expect(remainingOf({ totalQuantity: 10 })).toBe(10)
    expect(remainingOf({ totalQuantity: 10, remainingQuantity: 0 })).toBe(0)
    expect(remainingOf(null)).toBe(0)
  })
  it('works out the claimed share between 0 and 1', () => {
    expect(claimedShare({ totalQuantity: 10, remainingQuantity: 4 })).toBeCloseTo(0.6)
    expect(claimedShare({ totalQuantity: 0, remainingQuantity: 0 })).toBe(0)
    expect(claimedShare({ totalQuantity: 10, remainingQuantity: 12 })).toBe(0)
  })
})

describe('expiryLabel', () => {
  it('counts calendar days, not 24-hour blocks', () => {
    expect(expiryLabel(at(22, 23), at(22, 1))).toBe('Expires today, 11:00 pm')
    expect(expiryLabel(at(23, 1), at(22, 23))).toBe('Expires tomorrow, 1:00 am')
    expect(expiryLabel(at(22, 9), at(22, 10))).toBe('Expired at 9:00 am')
    expect(expiryLabel(at(25), at(22))).toBe('Expires in 3 days')
    expect(expiryLabel(at(21), at(22))).toBe('Expired yesterday')
    expect(expiryLabel(at(19), at(22))).toBe('Expired 3 days ago')
    expect(expiryLabel(null)).toBe('No expiry set')
  })
})

describe('pickupWindowLabel', () => {
  it('says when collection opens if it is later', () => {
    expect(pickupWindowLabel({ pickupFrom: at(22, 15), pickupUntil: at(22, 18) }, at(22, 10))).toBe(
      'Pickup today, 3:00 pm to today, 6:00 pm'
    )
  })
  it('says when collection closes if that is before expiry', () => {
    expect(pickupWindowLabel({ pickupUntil: at(23, 9), expiryDate: at(23, 20) }, at(22, 10))).toBe(
      'Collect by tomorrow, 9:00 am'
    )
  })
  it('stays quiet when the window is just "until it expires"', () => {
    expect(pickupWindowLabel({ pickupFrom: at(22, 8), pickupUntil: at(22, 20), expiryDate: at(22, 20) }, at(22, 10))).toBe(null)
    expect(pickupWindowLabel({}, at(22))).toBe(null)
  })
})

describe('distanceLabel', () => {
  it('uses metres under a kilometre', () => {
    expect(distanceLabel(0.42)).toBe('400 m away')
    expect(distanceLabel(0.01)).toBe('50 m away')
    expect(distanceLabel(3.44)).toBe('3.4 km away')
    expect(distanceLabel(null)).toBe(null)
  })
})

describe('hasLocation', () => {
  it('needs both numeric coordinates', () => {
    expect(hasLocation({ location: { lat: 6.9, lng: 79.8 } })).toBe(true)
    expect(hasLocation({ location: { lat: 6.9 } })).toBe(false)
    expect(hasLocation({ location: { lat: '6.9', lng: '79.8' } })).toBe(false)
    expect(hasLocation({})).toBe(false)
  })
})
