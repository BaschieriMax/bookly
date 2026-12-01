/**
 * Time zones shown by name and country in Italian (DEC-046): «Roma (Italia) · UTC+1» instead
 * of the IANA id «Europe/Rome», which stays the stored value. European zones only, as before;
 * a zone missing from the map falls back to its IANA city.
 */

const EUROPE: Record<string, [city: string, country: string]> = {
  Amsterdam: ['Amsterdam', 'NL'],
  Andorra: ['Andorra la Vella', 'AD'],
  Astrakhan: ['Astrachan', 'RU'],
  Athens: ['Atene', 'GR'],
  Belgrade: ['Belgrado', 'RS'],
  Berlin: ['Berlino', 'DE'],
  Bratislava: ['Bratislava', 'SK'],
  Brussels: ['Bruxelles', 'BE'],
  Bucharest: ['Bucarest', 'RO'],
  Budapest: ['Budapest', 'HU'],
  Busingen: ['Büsingen', 'DE'],
  Chisinau: ['Chișinău', 'MD'],
  Copenhagen: ['Copenaghen', 'DK'],
  Dublin: ['Dublino', 'IE'],
  Gibraltar: ['Gibilterra', 'GI'],
  Guernsey: ['Guernsey', 'GG'],
  Helsinki: ['Helsinki', 'FI'],
  Isle_of_Man: ['Isola di Man', 'IM'],
  Istanbul: ['Istanbul', 'TR'],
  Jersey: ['Jersey', 'JE'],
  Kaliningrad: ['Kaliningrad', 'RU'],
  Kirov: ['Kirov', 'RU'],
  Kiev: ['Kiev', 'UA'],
  Kyiv: ['Kiev', 'UA'],
  Lisbon: ['Lisbona', 'PT'],
  Ljubljana: ['Lubiana', 'SI'],
  London: ['Londra', 'GB'],
  Luxembourg: ['Lussemburgo', 'LU'],
  Madrid: ['Madrid', 'ES'],
  Malta: ['La Valletta', 'MT'],
  Mariehamn: ['Mariehamn', 'AX'],
  Minsk: ['Minsk', 'BY'],
  Monaco: ['Monaco', 'MC'],
  Moscow: ['Mosca', 'RU'],
  Oslo: ['Oslo', 'NO'],
  Paris: ['Parigi', 'FR'],
  Podgorica: ['Podgorica', 'ME'],
  Prague: ['Praga', 'CZ'],
  Riga: ['Riga', 'LV'],
  Rome: ['Roma', 'IT'],
  Samara: ['Samara', 'RU'],
  San_Marino: ['San Marino', 'SM'],
  Sarajevo: ['Sarajevo', 'BA'],
  Saratov: ['Saratov', 'RU'],
  Simferopol: ['Sinferopoli', 'UA'],
  Skopje: ['Skopje', 'MK'],
  Sofia: ['Sofia', 'BG'],
  Stockholm: ['Stoccolma', 'SE'],
  Tallinn: ['Tallinn', 'EE'],
  Tirane: ['Tirana', 'AL'],
  Ulyanovsk: ['Ul’janovsk', 'RU'],
  Vaduz: ['Vaduz', 'LI'],
  Vatican: ['Città del Vaticano', 'VA'],
  Vienna: ['Vienna', 'AT'],
  Vilnius: ['Vilnius', 'LT'],
  Volgograd: ['Volgograd', 'RU'],
  Warsaw: ['Varsavia', 'PL'],
  Zagreb: ['Zagabria', 'HR'],
  Zurich: ['Zurigo', 'CH'],
}

const regions = new Intl.DisplayNames(['it'], { type: 'region' })

export interface TimeZoneChoice {
  /** IANA id, what the API stores ("Europe/Rome"). */
  value: string
  /** "Roma (Italia)". */
  label: string
  /** "UTC+1", the offset today. */
  offset: string
  /** Words a search matches: Italian city and country, the IANA id. */
  keywords: string[]
}

/** "UTC+1", "UTC+5:30", "UTC" for the zone today. */
export function utcOffset(zone: string, at = new Date()): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value
  return (part ?? 'GMT').replace('GMT', 'UTC')
}

export function timeZoneChoice(zone: string): TimeZoneChoice {
  const key = zone.split('/').slice(1).join('/')
  const known = zone.startsWith('Europe/') ? EUROPE[key] : undefined
  const city = known?.[0] ?? (key.replaceAll('_', ' ').replaceAll('/', ' · ') || zone)
  const country = known ? regions.of(known[1]) : undefined
  return {
    value: zone,
    label: country && country !== city ? `${city} (${country})` : city,
    offset: utcOffset(zone),
    keywords: [city, country ?? '', zone],
  }
}

/** European zones by Italian name, Rome first, plus the current one when it is elsewhere. */
export function europeanTimeZones(current?: string): TimeZoneChoice[] {
  const zones = Intl.supportedValuesOf('timeZone').filter((z) => z.startsWith('Europe/'))
  const all = current && !zones.includes(current) ? [current, ...zones] : zones
  const rank = (z: string) => (z === current ? 0 : z === 'Europe/Rome' ? 1 : 2)
  return all
    .map(timeZoneChoice)
    .sort((a, b) => rank(a.value) - rank(b.value) || a.label.localeCompare(b.label, 'it'))
}
