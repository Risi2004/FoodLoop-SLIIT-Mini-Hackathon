import { describe, expect, it } from 'vitest'
import { claimStatus, noDriverYet } from './claims'

describe('claimStatus', () => {
  it.each([
    ['pending', 'waiting', 'Waiting for a driver'],
    [undefined, 'waiting', 'Waiting for a driver'],
    ['approved', 'on_the_way', 'Driver heading to the donor'],
    ['picked_up', 'on_the_way', 'On the way to you'],
    ['expired', 'expired', 'Expired before delivery'],
    ['delivered', 'delivered', 'Delivered'],
    ['cancelled', 'cancelled', 'Cancelled'],
  ])('%s → %s', (status, key, label) => {
    expect(claimStatus({ status })).toMatchObject({ key, label })
  })
})

describe('self-collect and no driver', () => {
  const now = new Date(2026, 11, 22, 12).getTime()
  const inMin = (m) => new Date(now + m * 60000).toISOString()

  it('labels claims the receiver is collecting', () => {
    expect(claimStatus({ status: 'pending', collection: 'self' }).label).toBe('You’re collecting it')
    expect(claimStatus({ status: 'delivered', collection: 'self' }).label).toBe('Collected')
  })

  it('warns in the last hour before pickup closes with no driver', () => {
    const waiting = { status: 'pending', collection: 'driver', deliveryStatus: 'available' }
    expect(noDriverYet({ ...waiting, pickupUntil: inMin(45) }, now)).toBe(true)
    expect(noDriverYet({ ...waiting, pickupUntil: inMin(120) }, now)).toBe(false)
    expect(noDriverYet({ ...waiting, pickupUntil: inMin(-5) }, now)).toBe(false)
    expect(noDriverYet({ ...waiting, status: 'approved', pickupUntil: inMin(45) }, now)).toBe(false)
    expect(noDriverYet({ ...waiting, collection: 'self', pickupUntil: inMin(45) }, now)).toBe(false)
  })
})
