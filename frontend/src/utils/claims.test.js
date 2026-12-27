import { describe, expect, it } from 'vitest'
import { claimStatus } from './claims'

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
