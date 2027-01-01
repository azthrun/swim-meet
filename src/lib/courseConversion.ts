// What a time in one course is worth in the others, by the factor-and-increment method US club
// software uses: yards to short course meters is a factor, short to long course meters adds time
// for the missing turns. An estimate only.

import type { Event } from '../data/queries'

type Race = Pick<Event, 'course_code' | 'stroke_code' | 'distance'>
export type Conversion = { course: string; distance: number; cs: number }

const COURSES = ['SCY', 'SCM', 'LCM']
const YARDS_TO_METERS = 1.11

/** Centiseconds that long course adds per 50 m. Relays are not here: they are not converted. */
const TURNS_PER_50: Record<string, number> = { FREE: 80, BACK: 60, BREAST: 100, FLY: 70, IM: 80 }

/** Freestyle events whose yards and meters distances differ; the factor is from yards to long course. */
const DISTANCE_FREE = [
  { yards: 500, meters: 400, factor: 0.8925 },
  { yards: 1000, meters: 800, factor: 0.8925 },
  { yards: 1650, meters: 1500, factor: 1.02 },
]

/** One swim's time in the other courses, leaving out a course without the event. */
export function conversionsOf(cs: number, from: Race, events: readonly Race[]): Conversion[] {
  const perFifty = TURNS_PER_50[from.stroke_code]
  if (perFifty === undefined) return []

  const inYards = from.course_code === 'SCY'
  const long =
    from.stroke_code === 'FREE'
      ? DISTANCE_FREE.find((row) => (inYards ? row.yards : row.meters) === from.distance)
      : undefined
  const meters = long?.meters ?? from.distance
  const turns = (perFifty * meters) / 50
  // Yards to short course meters. Distance freestyle has its factor to long course instead.
  const factor = long?.factor ?? YARDS_TO_METERS
  const offset = long ? turns : 0

  const scm = inYards ? cs * factor - offset : from.course_code === 'LCM' ? cs - turns : cs
  const times: Record<string, number> = { SCY: (scm + offset) / factor, SCM: scm, LCM: scm + turns }

  return COURSES.flatMap((course) => {
    const distance = course === 'SCY' ? (long?.yards ?? from.distance) : meters
    const converted = Math.round(times[course]!)
    const swum = events.some(
      (event) =>
        event.course_code === course && event.stroke_code === from.stroke_code && event.distance === distance,
    )
    return course !== from.course_code && swum && converted > 0 ? [{ course, distance, cs: converted }] : []
  })
}
