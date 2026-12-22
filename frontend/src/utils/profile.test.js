import { describe, expect, it } from 'vitest'
import { displayNameOf, donorProfileOf, initialsOf, receiverProfileOf } from './profile'

describe('displayNameOf', () => {
  it('uses the role name, then the email', () => {
    expect(displayNameOf({ businessName: 'Fresh Bakes' })).toBe('Fresh Bakes')
    expect(displayNameOf({ receiverName: 'City Kitchen' })).toBe('City Kitchen')
    expect(displayNameOf({ driverName: 'Nimal' })).toBe('Nimal')
    expect(displayNameOf({ email: 'sam@example.com' })).toBe('sam')
    expect(displayNameOf(null)).toBe('Your account')
  })
})

describe('initialsOf', () => {
  it('takes up to two initials', () => {
    expect(initialsOf('fresh bakes bakery')).toBe('FB')
    expect(initialsOf('Nimal')).toBe('N')
    expect(initialsOf('')).toBe('FL')
  })
})

describe('profile details', () => {
  const user = { businessName: 'B', receiverName: 'R', email: 'e@x.com', contactNo: '077', address: 'A', createdAt: '2026-09-04' }
  it('reads the fields the server stores for each role', () => {
    expect(donorProfileOf(user)).toEqual({ name: 'B', email: 'e@x.com', contactNo: '077', address: 'A', joinedAt: '2026-09-04' })
    expect(receiverProfileOf(user).name).toBe('R')
    expect(receiverProfileOf({})).toEqual({ name: '', email: '', contactNo: '', address: '', joinedAt: null })
  })
})
