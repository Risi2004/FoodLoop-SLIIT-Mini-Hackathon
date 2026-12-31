import { describe, expect, it } from 'vitest'
import { allergenText, hasAllergens } from './foodSafety'

describe('allergenText', () => {
  it('names what the donor ticked', () => {
    expect(allergenText({ allergensDeclared: true, allergens: ['nuts'] })).toBe('Contains nuts')
    expect(allergenText({ allergensDeclared: true, allergens: ['nuts', 'dairy', 'egg'] })).toBe(
      'Contains nuts, dairy and egg'
    )
  })
  it('tells "none of these" apart from "never asked"', () => {
    expect(allergenText({ allergensDeclared: true, allergens: [] })).toBe('No common allergens')
    expect(allergenText({ allergens: [] })).toBe('Allergens not stated')
    expect(allergenText(null)).toBe('Allergens not stated')
  })
  it('hasAllergens is only true for named allergens', () => {
    expect(hasAllergens({ allergensDeclared: true, allergens: ['soy'] })).toBe(true)
    expect(hasAllergens({ allergensDeclared: true, allergens: [] })).toBe(false)
    expect(hasAllergens({ allergens: ['soy'] })).toBe(false)
  })
})
