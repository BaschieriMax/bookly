/** "Luca Bianchi" → "LB", "Barbiere 2" → "B2": the round avatar of people without a photo. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}
