/** Allergens and storage, as the donor answered them. Keys match the server's list. */
export const ALLERGENS = [
  ['nuts', 'Nuts'],
  ['dairy', 'Dairy'],
  ['egg', 'Egg'],
  ['gluten', 'Gluten'],
  ['soy', 'Soy'],
  ['fish', 'Fish'],
  ['shellfish', 'Shellfish'],
  ['sesame', 'Sesame'],
]

const LABEL = Object.fromEntries(ALLERGENS)

/**
 * One line about allergens for a donation or delivery:
 * "Contains nuts and dairy", "No common allergens", or "Allergens not stated"
 * for listings from before donors were asked.
 */
export function allergenText(item) {
  if (!item?.allergensDeclared) return 'Allergens not stated'
  const names = (item.allergens || []).map((key) => (LABEL[key] || key).toLowerCase())
  if (names.length === 0) return 'No common allergens'
  if (names.length === 1) return `Contains ${names[0]}`
  return `Contains ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** True when the donor named at least one allergen. */
export function hasAllergens(item) {
  return Boolean(item?.allergensDeclared && item.allergens?.length)
}
