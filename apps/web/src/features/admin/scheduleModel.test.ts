import { describe, expect, it } from 'vitest'
import {
  copyDay,
  defaultCopyTargets,
  toEditable,
  toIntervals,
  weekGroups,
  weekSignature,
} from './scheduleModel'

const full = (dayOfWeek: number) => [
  { dayOfWeek, start: '09:00:00', end: '13:00:00' },
  { dayOfWeek, start: '14:30:00', end: '19:00:00' },
]

describe('weekGroups', () => {
  it('joins consecutive days with the same hours, Monday first and Sunday last', () => {
    const week = [...[1, 2, 3, 4, 5].flatMap(full), { dayOfWeek: 6, start: '09:00', end: '13:00' }]

    expect(weekGroups(week)).toEqual([
      { from: 1, to: 5, ranges: '09:00–13:00 · 14:30–19:00' },
      { from: 6, to: 6, ranges: '09:00–13:00' },
      { from: 0, to: 0, ranges: '' },
    ])
  })

  it('keeps a closed Monday apart from the rest of the week', () => {
    expect(weekGroups([2, 3].flatMap(full)).map((g) => [g.from, g.to])).toEqual([
      [1, 1],
      [2, 3],
      [4, 0],
    ])
  })
})

describe('copyDay', () => {
  it('replaces the hours of the chosen days with copies of the source day', () => {
    const week = toEditable([...full(1), { dayOfWeek: 2, start: '10:00', end: '12:00' }])

    const copied = copyDay(week, 1, new Set([2, 3]))

    expect(toIntervals(copied)).toEqual([
      ...full(1).map((i) => ({ ...i, start: i.start.slice(0, 5), end: i.end.slice(0, 5) })),
      { dayOfWeek: 2, start: '09:00', end: '13:00' },
      { dayOfWeek: 2, start: '14:30', end: '19:00' },
      { dayOfWeek: 3, start: '09:00', end: '13:00' },
      { dayOfWeek: 3, start: '14:30', end: '19:00' },
    ])
    // New rows get their own keys, so React keeps them apart.
    expect(new Set(copied.map((i) => i.key)).size).toBe(copied.length)
  })

  it('preselects every other day except Sunday', () => {
    expect([...defaultCopyTargets(1)]).toEqual([2, 3, 4, 5, 6])
    expect([...defaultCopyTargets(0)]).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('weekSignature', () => {
  it('compares API and edited weeks whatever the order and the seconds', () => {
    const api = [...full(1)].reverse()
    expect(weekSignature(api)).toBe(weekSignature(toEditable(full(1))))
  })
})
