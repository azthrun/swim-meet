import { describe, expect, it } from 'vitest'
import { conversionsOf } from './courseConversion'

const race = (course_code: string, stroke_code: string, distance: number) => ({ course_code, stroke_code, distance })
const sameIn = (courses: string[], stroke: string, distances: number[]) =>
  courses.flatMap((course) => distances.map((distance) => race(course, stroke, distance)))

const events = [
  ...sameIn(['SCY', 'SCM'], 'FREE', [25, 50, 100, 200]),
  ...sameIn(['LCM'], 'FREE', [50, 100, 200]),
  ...sameIn(['SCY'], 'FREE', [500, 1000, 1650]),
  ...sameIn(['SCM', 'LCM'], 'FREE', [400, 800, 1500]),
  ...sameIn(['SCY', 'SCM', 'LCM'], 'BACK', [100]),
  ...sameIn(['SCY', 'SCM', 'LCM'], 'BREAST', [100]),
  ...sameIn(['SCY', 'SCM', 'LCM'], 'FLY', [200]),
  ...sameIn(['SCY', 'SCM'], 'IM', [100, 200, 400]),
  ...sameIn(['LCM'], 'IM', [200, 400]),
  ...sameIn(['SCY', 'SCM', 'LCM'], 'FREE_RELAY', [200, 400]),
]
const convert = (cs: number, course: string, stroke: string, distance: number) =>
  conversionsOf(cs, race(course, stroke, distance), events).map((c) => [c.course, c.distance, c.cs])

describe('conversionsOf', () => {
  it('converts from each course to the other two', () => {
    expect(convert(9000, 'SCY', 'FREE', 100)).toEqual([['SCM', 100, 9990], ['LCM', 100, 10150]])
    expect(convert(9990, 'SCM', 'FREE', 100)).toEqual([['SCY', 100, 9000], ['LCM', 100, 10150]])
    expect(convert(10150, 'LCM', 'FREE', 100)).toEqual([['SCY', 100, 9000], ['SCM', 100, 9990]])
  })

  it('adds the turns of each stroke', () => {
    expect(convert(10000, 'SCM', 'BACK', 100)).toContainEqual(['LCM', 100, 10120])
    expect(convert(10000, 'SCM', 'BREAST', 100)).toContainEqual(['LCM', 100, 10200])
    expect(convert(20000, 'SCM', 'FLY', 200)).toContainEqual(['LCM', 200, 20280])
    expect(convert(40000, 'SCM', 'IM', 400)).toContainEqual(['LCM', 400, 40640])
  })

  it('pairs distance freestyle with its meters distance', () => {
    expect(convert(36000, 'SCY', 'FREE', 500)).toEqual([['SCM', 400, 31490], ['LCM', 400, 32130]])
    expect(convert(32130, 'LCM', 'FREE', 400)).toEqual([['SCY', 500, 36000], ['SCM', 400, 31490]])
    expect(convert(31490, 'SCM', 'FREE', 400)).toEqual([['SCY', 500, 36000], ['LCM', 400, 32130]])
    expect(convert(80000, 'SCY', 'FREE', 1000)).toEqual([['SCM', 800, 70120], ['LCM', 800, 71400]])
    expect(convert(120000, 'SCY', 'FREE', 1650)).toEqual([['SCM', 1500, 120000], ['LCM', 1500, 122400]])
  })

  it('leaves out a course without the event', () => {
    expect(convert(2000, 'SCY', 'FREE', 25)).toEqual([['SCM', 25, 2220]])
    expect(convert(9000, 'SCY', 'IM', 100)).toEqual([['SCM', 100, 9990]])
  })

  it('does not convert relays', () => {
    expect(convert(12000, 'SCY', 'FREE_RELAY', 200)).toEqual([])
  })
})
