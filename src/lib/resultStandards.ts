// The result standards page (#30): where one swim's official time sits among the standards the
// database measured it against. Which standards apply (age group, gender, which championships)
// is decided in the database (ADR 0002); ordering and arithmetic happen here.

import type { Entry } from '../data/queries'
import { SWUM } from './personalBests'

/**
 * Whether a result gets the standards page: an official, swum, individual one, saved. The
 * database measures only those, and an unsaved edit has not reached it yet.
 */
export function hasStandards(entry: Entry, relay: boolean, unsaved = false): boolean {
  return !relay && !unsaved && entry.result?.status_code === SWUM && entry.result.official_time_cs !== null
}

/** Whether a swim reached a standard, and by how much it is under (met) or still to go. */
export type StandardStatus = { met: boolean; deltaCs: number }

/** A tie counts as met, as in the database's levels. */
export function standardStatus(resultCs: number, standardCs: number): StandardStatus {
  return resultCs <= standardCs
    ? { met: true, deltaCs: standardCs - resultCs }
    : { met: false, deltaCs: resultCs - standardCs }
}

/** One row of `result_standards`, as the database answers. */
export type ResultStandardRow = {
  /** Null for a motivational standard. */
  championship_code: string | null
  /** Motivational standards only. */
  level_code: string | null
  /** Championship standards only: QUALIFYING or BONUS. */
  kind_code: string | null
  age_group_code: string
  gender_code: string
  /** The day the swimmer's age was taken on. */
  age_on: string
  time_cs: number
  /** The result's official time. */
  result_time_cs: number
}

export type StandardsLine =
  | { kind: 'standard'; code: string; timeCs: number; status: StandardStatus }
  | { kind: 'swim'; timeCs: number }

/** One standard set: the motivational standards, or one championship's. */
export type StandardsCard = {
  /** Null for the motivational standards. */
  championshipCode: string | null
  ageGroupCode: string
  genderCode: string
  ageOn: string
  /** Fastest to slowest, with the swim among them. */
  lines: StandardsLine[]
}

export function resultStandardCards(rows: readonly ResultStandardRow[]): StandardsCard[] {
  const sets = new Map<string | null, ResultStandardRow[]>()
  for (const row of rows) sets.set(row.championship_code, [...(sets.get(row.championship_code) ?? []), row])
  // Motivational first, then championships by the day they start (each row's age_on).
  const order = [...sets.entries()].sort(([a, rowsA], [b, rowsB]) => {
    if (a === null || b === null) return a === null ? (b === null ? 0 : -1) : 1
    return rowsA[0]!.age_on.localeCompare(rowsB[0]!.age_on) || a.localeCompare(b)
  })
  return order.map(([championshipCode, setRows]) => {
    const first = setRows[0]!
    const swimCs = first.result_time_cs
    const standards: StandardsLine[] = [...setRows]
      .sort((a, b) => a.time_cs - b.time_cs)
      .map((row) => ({
        kind: 'standard',
        code: (row.level_code ?? row.kind_code)!,
        timeCs: row.time_cs,
        status: standardStatus(swimCs, row.time_cs),
      }))
    // Above the first standard the swim meets: on a tie it goes above the standard.
    const at = standards.findIndex((line) => line.kind === 'standard' && swimCs <= line.timeCs)
    const swim: StandardsLine = { kind: 'swim', timeCs: swimCs }
    const lines = at === -1 ? [...standards, swim] : [...standards.slice(0, at), swim, ...standards.slice(at)]
    return {
      championshipCode,
      ageGroupCode: first.age_group_code,
      genderCode: first.gender_code,
      ageOn: first.age_on,
      lines,
    }
  })
}
