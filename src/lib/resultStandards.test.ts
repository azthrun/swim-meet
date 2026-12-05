import { describe, expect, it } from 'vitest'
import type { Entry, Result } from '../data/queries'
import { hasStandards, resultStandardCards, standardStatus, type ResultStandardRow } from './resultStandards'

describe('standardStatus', () => {
  it('a faster swim meets the standard, by how far under', () => {
    // 29.48 against BB 30.49
    expect(standardStatus(2948, 3049)).toEqual({ met: true, deltaCs: 101 })
  })

  it('a slower swim has the rest to go', () => {
    // 29.48 against A 28.09
    expect(standardStatus(2948, 2809)).toEqual({ met: false, deltaCs: 139 })
  })

  it('a tie meets the standard', () => {
    expect(standardStatus(2789, 2789)).toEqual({ met: true, deltaCs: 0 })
  })
})

// The design's sample: 50 Freestyle SCY, official 29.48, a boy of 11-12 at a meet starting Nov 14.
const MEET_DAY = '2026-11-14'
const motivational = (level_code: string, time_cs: number): ResultStandardRow => ({
  championship_code: null,
  level_code,
  kind_code: null,
  age_group_code: '11_12',
  gender_code: 'M',
  age_on: MEET_DAY,
  time_cs,
  result_time_cs: 2948,
})
const championship = (code: string, age_on: string, kind_code: string, time_cs: number, result_time_cs = 2948) => ({
  championship_code: code,
  level_code: null,
  kind_code,
  age_group_code: '11_12',
  gender_code: 'M',
  age_on,
  time_cs,
  result_time_cs,
})
const ladder = [
  motivational('B', 3279),
  motivational('BB', 3049),
  motivational('A', 2809),
  motivational('AA', 2699),
  motivational('AAA', 2579),
  motivational('AAAA', 2459),
]
/** A card's lines as "code time status" strings, the swim as "swim time". */
const lines = (card: ReturnType<typeof resultStandardCards>[number]) =>
  card.lines.map((line) =>
    line.kind === 'swim'
      ? `swim ${line.timeCs}`
      : `${line.code} ${line.timeCs} ${line.status.met ? 'under' : 'to go'} ${line.status.deltaCs}`,
  )

describe('resultStandardCards', () => {
  it('lists a card fastest to slowest with the swim placed by its time', () => {
    const [card, ...rest] = resultStandardCards(ladder)
    expect(rest).toEqual([])
    expect(card).toMatchObject({ championshipCode: null, ageGroupCode: '11_12', genderCode: 'M', ageOn: MEET_DAY })
    expect(lines(card!)).toEqual([
      'AAAA 2459 to go 489',
      'AAA 2579 to go 369',
      'AA 2699 to go 249',
      'A 2809 to go 139',
      'swim 2948',
      'BB 3049 under 101',
      'B 3279 under 331',
    ])
  })

  it('puts the motivational card first, then championships soonest first', () => {
    const cards = resultStandardCards([
      championship('TAGS_SC_2027', '2027-03-04', 'QUALIFYING', 2309),
      championship('GULF_SC_AG_2026', '2026-12-04', 'QUALIFYING', 2789),
      ...ladder,
      championship('TAGS_SC_2027', '2027-03-04', 'BONUS', 2329),
    ])
    expect(cards.map((card) => [card.championshipCode, card.ageOn])).toEqual([
      [null, MEET_DAY],
      ['GULF_SC_AG_2026', '2026-12-04'],
      ['TAGS_SC_2027', '2027-03-04'],
    ])
  })

  it('puts a swim faster than every standard first, and one slower than every standard last', () => {
    const [fast] = resultStandardCards([championship('TAGS_SC_2027', '2027-03-04', 'BONUS', 2329, 2290), championship('TAGS_SC_2027', '2027-03-04', 'QUALIFYING', 2309, 2290)])
    expect(lines(fast!)).toEqual(['swim 2290', 'QUALIFYING 2309 under 19', 'BONUS 2329 under 39'])
    const [slow] = resultStandardCards([championship('TAGS_SC_2027', '2027-03-04', 'BONUS', 2329), championship('TAGS_SC_2027', '2027-03-04', 'QUALIFYING', 2309)])
    expect(lines(slow!)).toEqual(['QUALIFYING 2309 to go 639', 'BONUS 2329 to go 619', 'swim 2948'])
  })

  it('puts a swim that ties a standard above it, as met', () => {
    const [card] = resultStandardCards([championship('GULF_SC_AG_2026', '2026-12-04', 'QUALIFYING', 2789, 2789)])
    expect(lines(card!)).toEqual(['swim 2789', 'QUALIFYING 2789 under 0'])
  })

  it('has no cards when the database measured the swim against nothing', () => {
    expect(resultStandardCards([])).toEqual([])
  })
})

describe('hasStandards', () => {
  const entry = (result: Partial<Result> | null) =>
    ({
      id: 'e',
      result: result && { status_code: 'SWUM', live_time_cs: null, official_time_cs: 2948, notes: null, ...result },
    }) as Entry

  it('is true for an official, swum, individual result', () => {
    expect(hasStandards(entry({}), false)).toBe(true)
  })

  it('is false for a relay, a live-only time, a DQ, a No Show or no result', () => {
    expect(hasStandards(entry({}), true)).toBe(false)
    expect(hasStandards(entry({ official_time_cs: null, live_time_cs: 2950 }), false)).toBe(false)
    expect(hasStandards(entry({ status_code: 'DQ' }), false)).toBe(false)
    expect(hasStandards(entry({ status_code: 'NS', official_time_cs: null }), false)).toBe(false)
    expect(hasStandards(entry(null), false)).toBe(false)
  })

  it('is false while a save is on its way: the database has not got that time yet', () => {
    expect(hasStandards(entry({}), false, true)).toBe(false)
  })
})
