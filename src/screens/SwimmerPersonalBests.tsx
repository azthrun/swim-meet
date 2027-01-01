import { Trophy } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { StandardLevelBadge } from '../components/swim'
import { BadgePill, EmptyState, Segmented } from '../components/ui'
import { usePendingResults } from '../data/PendingResultsContext'
import type { Event } from '../data/queries'
import { useI18n } from '../i18n/I18nContext'
import { formatDate } from '../lib/dates'
import { shownGap, shownLevel } from '../lib/standards'
import { formatTime } from '../lib/time'
import { useSwimmerContext } from './Swimmer'

const CELL = 'border-t border-l border-hairline'
/**
 * Distance, time, date and gap, standard: the columns line up down the whole list. The narrowest
 * phones have no room for the fourth, so there the standard goes under the date.
 */
const LIST_ROW =
  'grid grid-cols-[2.25rem_1fr_auto_4.25rem] items-center gap-x-xs px-sm max-[374px]:grid-cols-[2.25rem_1fr_auto]'

/**
 * One course at a time. A grid on a wide screen: strokes down, distances across. On a phone the
 * grid would need sideways scrolling, so there it is a list grouped by stroke, one row per event.
 * Relays never have a personal best.
 */
export function SwimmerPersonalBests() {
  const { swimmer, entries, lookups, bests, standards } = useSwimmerContext()
  const { m, lang, name, fill } = useI18n()
  const { pending } = usePendingResults()
  const [params, setParams] = useSearchParams()

  if (bests.best.size === 0 && bests.provisional.size === 0) {
    return (
      <EmptyState icon={Trophy} title={m.noPersonalBestsTitle}>
        {m.noPersonalBestsBody}
      </EmptyState>
    )
  }

  // Open on the course swum most recently unless the link names one.
  const latest = [...entries].sort((a, b) => b.swim_date.localeCompare(a.swim_date))[0]?.meet.course_code
  const requested = params.get('course')
  const course = lookups.course.get(requested ?? '') ?? lookups.course.get(latest ?? '') ?? lookups.courses[0]!

  const strokes = lookups.strokes.filter((stroke) => !stroke.is_relay)
  const events = lookups.events.filter(
    (event) => event.course_code === course.code && strokes.some((stroke) => stroke.code === event.stroke_code),
  )
  const distances = [...new Set(events.map((event) => event.distance))].sort((a, b) => a - b)

  const historyOf = (event: Event) => `/swimmers/${swimmer.slug}/results?group=event&only=${event.id}`
  /** What to show for one event, or null when there is no time in it. */
  const shownBest = (event: Event) => {
    const best = bests.best.get(event.id)
    const provisional = bests.provisional.get(event.id)
    if (!best && !provisional) return null
    const bestEntry = best && entries.find((entry) => entry.id === best.entryId)
    const unsaved = best ? pending.has(best.entryId) : false
    const gap = bestEntry ? shownGap(bestEntry, standards, unsaved) : null
    return {
      best,
      provisional,
      level: bestEntry ? shownLevel(bestEntry, standards, unsaved) : null,
      gapLabel: gap
        ? fill(m.gapToLevel, { gap: formatTime(gap.gapCs), level: name(lookups.level.get(gap.levelCode)) })
        : null,
    }
  }

  return (
    <>
      <Segmented
        label={m.course}
        value={course.code}
        onChange={(code) => setParams({ course: code }, { replace: true, preventScrollReset: true })}
        options={lookups.courses.map((c) => ({ value: c.code, label: c.code, title: name(c) }))}
      />
      <div className="flex items-baseline gap-xs">
        <h2 className="flex-1 type-heading-3">{name(course)}</h2>
        <span className="type-caption text-muted">{m.officialTimesOnly}</span>
      </div>
      <div className="overflow-hidden rounded-card border border-hairline bg-card tabular md:hidden">
        {strokes.map((stroke) => {
          const strokeEvents = events
            .filter((event) => event.stroke_code === stroke.code)
            .sort((a, b) => a.distance - b.distance)
          if (strokeEvents.length === 0) return null
          return (
            <section key={stroke.code} className="border-t border-hairline first:border-t-0">
              <h3 className="bg-canvas px-sm py-xs type-eyebrow text-muted uppercase">{name(stroke)}</h3>
              <ul>
                {strokeEvents.map((event) => {
                  const shown = shownBest(event)
                  return (
                    <li key={event.id} className="border-t border-hairline">
                      {shown ? (
                        <Link to={historyOf(event)} className={`min-h-12 py-xxs no-underline active:bg-canvas ${LIST_ROW}`}>
                          <span className="type-body-sm text-secondary">{event.distance}</span>
                          <span className="flex flex-col items-start gap-xxs">
                            {shown.best ? (
                              <span className="type-title text-heading">{formatTime(shown.best.timeCs)}</span>
                            ) : null}
                            {shown.provisional ? (
                              <BadgePill ring="dashed" dot="bg-accent-green" title={m.provisionalPersonalBest}>
                                {formatTime(shown.provisional.timeCs)}
                              </BadgePill>
                            ) : null}
                          </span>
                          <span className="flex flex-col items-end type-caption whitespace-nowrap">
                            {shown.best ? (
                              <span className="text-muted">{formatDate(shown.best.swimDate, lang)}</span>
                            ) : null}
                            {shown.gapLabel ? <span className="text-secondary">{shown.gapLabel}</span> : null}
                          </span>
                          <span className="flex justify-end max-[374px]:col-start-3">
                            <StandardLevelBadge code={shown.level} lookups={lookups} />
                          </span>
                        </Link>
                      ) : (
                        <div className={`min-h-9 ${LIST_ROW}`}>
                          <span className="type-body-sm text-muted">{event.distance}</span>
                          <span className="type-caption text-muted">{m.noRecord}</span>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
      {/* Positioned, so the badges' screen-reader text is clipped here and does not widen the page. */}
      <div className="relative hidden overflow-x-auto rounded-card border border-hairline bg-card md:block">
        <table className="w-full border-collapse tabular">
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 w-28 min-w-28 border-b border-hairline bg-canvas px-md py-sm text-left type-eyebrow text-muted uppercase"
              >
                {m.stroke}
              </th>
              {distances.map((distance) => (
                <th
                  key={distance}
                  scope="col"
                  className="min-w-24 border-b border-hairline bg-canvas p-sm text-left type-eyebrow text-muted"
                >
                  {distance}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {strokes.map((stroke, row) => (
              <tr key={stroke.code}>
                <th
                  scope="row"
                  className={`sticky left-0 h-16 min-w-28 bg-card px-md py-sm text-left type-body-sm font-medium ${
                    row === 0 ? '' : 'border-t border-hairline'
                  }`}
                >
                  {name(stroke)}
                </th>
                {distances.map((distance) => {
                  const border = row === 0 ? 'border-l border-hairline' : CELL
                  const event = events.find((e) => e.stroke_code === stroke.code && e.distance === distance)
                  if (!event) {
                    return <td key={distance} aria-label={m.notAnEvent} className={`bg-canvas ${border}`} />
                  }
                  const shown = shownBest(event)
                  if (!shown) return <td key={distance} className={border} />
                  const { best, provisional, level, gapLabel } = shown
                  return (
                    <td key={distance} className={`p-0 align-top ${border}`}>
                      <Link
                        to={historyOf(event)}
                        className="flex min-h-16 flex-col items-start gap-xxs px-sm py-xs text-heading no-underline"
                      >
                        {best ? (
                          <>
                            <span className="type-title">{formatTime(best.timeCs)}</span>
                            <span className="type-caption whitespace-nowrap text-muted">
                              {formatDate(best.swimDate, lang)}
                            </span>
                            <StandardLevelBadge code={level} lookups={lookups} />
                            {gapLabel ? (
                              <span className="type-caption whitespace-nowrap text-secondary">{gapLabel}</span>
                            ) : null}
                          </>
                        ) : null}
                        {provisional ? (
                          <BadgePill ring="dashed" dot="bg-accent-green" title={m.provisionalPersonalBest}>
                            {formatTime(provisional.timeCs)}
                          </BadgePill>
                        ) : null}
                      </Link>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="type-caption text-muted">
        <span className="hidden md:inline">{m.pbScrollHint} </span>
        {m.pbHint}
      </p>
      <div className="flex flex-col gap-xs rounded-card border border-hairline bg-card p-md">
        <span className="type-eyebrow text-muted uppercase">{m.key}</span>
        <div className="flex items-center gap-sm type-caption text-secondary">
          <BadgePill ring="dashed" dot="bg-accent-green">
            {formatTime(2948)}
          </BadgePill>
          <span>{m.keyProvisional}</span>
        </div>
        {standards.levels.size > 0 ? (
          <div className="flex items-center gap-sm type-caption text-secondary">
            <StandardLevelBadge code={[...standards.levels.values()][0]!} lookups={lookups} />
            <span>{m.keyStandard}</span>
          </div>
        ) : null}
        {standards.gaps.size > 0 ? (
          <div className="flex items-center gap-sm type-caption text-secondary">
            <span className="flex-none whitespace-nowrap">
              {fill(m.gapToLevel, { gap: formatTime(84), level: name(lookups.level.get('A')) })}
            </span>
            <span>{m.keyGap}</span>
          </div>
        ) : null}
        <div className="hidden items-center gap-sm type-caption text-secondary md:flex">
          <span className="h-6 w-10 flex-none rounded-xs border border-hairline bg-canvas" />
          <span>{m.keyNotAnEvent}</span>
        </div>
      </div>
    </>
  )
}
