import { describe, expect, it } from 'vitest'
import { keyToBytes, pushSupported } from './push'

describe('keyToBytes', () => {
  it('turns a base64url push key into the bytes the browser wants', () => {
    // "+/8=" in plain base64 is 0xfb 0xff; base64url writes it "-_8" with no padding
    expect(Array.from(keyToBytes('-_8'))).toEqual([0xfb, 0xff])
    expect(Array.from(keyToBytes('AQID'))).toEqual([1, 2, 3])
  })
})

describe('pushSupported', () => {
  it('is false where there is no service worker support', () => {
    expect(pushSupported()).toBe(false)
  })
})
