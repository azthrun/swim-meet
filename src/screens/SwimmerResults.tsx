import { ChevronDown, ListFilter, ListOrdered, Pencil, Timer, Users, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import {
  ConvertedTimes,
  CourseBadge,
  Drop,
  PendingMark,
  PersonalBestBadge,
  RelayBadge,
  RelayTile,
  StandardLevelBadge,
  StatusBlock,
  UnofficialBadge,
  useEventLabel,
} from '../components/swim'
import { Modal } from '../components/feedback'
import { TimeChart } from '../components/TimeChart'
import { TimeEntrySheet } from '../components/TimeEntrySheet'
import { buttonClass, EmptyState, FilterSelect, iconButtonClass, Segmented, type Option } from '../components/ui'
import { useOverlayParam } from '../components/useOverlayParam'
import { useSheetEntry } from '../components/useSheetEntry'
import { usePendingResults } from '../data/PendingResultsContext'
import type { Entry } from '../data/queries'
import { useI18n } from '../i18n/I18nContext'
import { formatDate, formatDateRange, formatDay } from '../lib/dates'
import {
  byMeetOrder,
  dropAgainstSeed,
  groupBy,
  isRelay,
  newestFirst,
  personalBestBadge,
  shownTime,
} from '../lib/entries'
import { TIMED_FINAL } from '../lib/entryForms'
import { SWUM } from '../lib/personalBests'
import { hasStandards } from '../lib/resultStandards'
import { seasonLabel, seasonOf } from '../lib/season'
import { shownLevel } from '../lib/standards'
import { formatTime } from '../lib/time'
import { chartPointsOf } from '../lib/timeChart'
import { useSwimmerContext } from './Swimmer'

const ALL = ''

/** The time or, when the entry was not simply swum, how it ended. */
function Outcome({ entry, relay }: { entry: Entry; relay: boolean }) {
  const { lookups } = useSwimmerContext()
  const { m } = useI18n()
  const time = shownTime(entry)
  const status = entry.result?.status_code ?? SWUM
  if (status !== SWUM) {
    return <StatusBlock statusCode={status} timeCs={time?.cs ?? null} lookups={lookups} />
  }
  return (
    <div className="flex flex-col items-end gap-xxs">
      {relay ? <span className="type-eyebrow text-muted uppercase">{m.teamTime}</span> : null}
      {time ? (
        <span className={`type-heading-2 tabular ${time.official ? 'text-heading' : 'text-secondary'}`}>
          {formatTime(time.cs)}
        </span>
      ) : (
        <span aria-label={m.noTimeYet} className="type-heading-2 text-faint">
          —
        </span>
      )}
      {time && !time.official ? <UnofficialBadge /> : null}
    </div>
  )
}

export function SwimmerResults() {
  const { swimmer, entries, loadedEntries, lookups, bests, standards, canEdit } = useSwimmerContext()
  const { m, lang, fill, name, pick } = useI18n()
  const { pending } = usePendingResults()
  const { status, accessLoading } = useAuth()
  const sheet = useSheetEntry()
  const eventLabel = useEventLabel(lookups)
  // All of this screen's view lives in the query, so back from another page lands on it unchanged:
  // group, the filters (`only` is the single-event filter the personal bests grid links to), and
  // the event details modal (`event`, with `history` when its results list is toggled by hand).
  const [params, setParams] = useSearchParams()
  // An event card shows its latest result; the chart and all results open in a modal.
  const details = useOverlayParam('event')
  const historyId = useId()

  const group = params.get('group') === 'event' ? 'event' : 'meet'
  const course = params.get('course') ?? ALL
  const stroke = params.get('stroke') ?? ALL
  const season = params.get('season') ?? ALL
  const eventId = params.get('only') ?? ALL

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value === ALL || (key === 'group' && value === 'meet')) next.delete(key)
    else next.set(key, value)
    // Picking a course or stroke by hand leaves the single-event view.
    if (key === 'course' || key === 'stroke') next.delete('only')
    setParams(next, { replace: true, preventScrollReset: true })
  }

  // Editors only. The sheet works from the entry as loaded, and has no "next" outside a meet.
  const sheetEntry = canEdit ? loadedEntries.find((entry) => entry.id === sheet.entryId) : undefined
  const timeEntrySheet = sheetEntry ? (
    <TimeEntrySheet
      entry={sheetEntry}
      swimmer={swimmer}
      lookups={lookups}
      history={entries}
      onClose={sheet.close}
      onNext={sheet.advance}
    />
  ) : null

  const results = entries.filter((entry) => entry.result)
  const strokeOf = (entry: Entry) => lookups.event.get(entry.event_id)?.stroke_code
  const shown = results.filter(
    (entry) =>
      (course === ALL || entry.meet.course_code === course) &&
      (stroke === ALL || strokeOf(entry) === stroke) &&
      (season === ALL || String(seasonOf(entry.swim_date)) === season) &&
      (eventId === ALL || String(entry.event_id) === eventId),
  )

  // The modal shows only an event with a shown result. When its event goes (its last result cleared,
  // or a link to an event filtered out or unknown), close it properly rather than leave a dead history
  // step behind. Not while the time entry sheet is shown over it: stepping back would close the sheet.
  // Nor while a linked sheet may yet show: until the session and access are in, an editor reads as not one.
  const sheetPending = sheet.entryId !== null && (status === 'loading' || accessLoading)
  const detailsGone =
    details.value !== null &&
    sheetEntry === undefined &&
    !sheetPending &&
    !shown.some((entry) => entry.event_id === Number(details.value))
  // Closing lands a render later; this keeps the renders in between from stepping back twice.
  const closedFrom = useRef<string | null>(null)
  const search = params.toString()
  useEffect(() => {
    if (!detailsGone) closedFrom.current = null
    if (!detailsGone || closedFrom.current === search) return
    closedFrom.current = search
    details.close(['history'])
  }, [detailsGone, search, details])

  if (results.length === 0) {
    return (
      <>
        <EmptyState icon={Timer} title={m.noResultsTitle}>
          {m.noResultsBody}
        </EmptyState>
        {timeEntrySheet}
      </>
    )
  }

  const all: Option = { value: ALL, label: m.all }
  const seasons = [...new Set(results.map((entry) => seasonOf(entry.swim_date)))].sort((a, b) => b - a)
  const filtered = course !== ALL || stroke !== ALL || season !== ALL || eventId !== ALL

  const notes = (entry: Entry) => entry.result?.notes || entry.notes
  const badges = (entry: Entry, long: boolean) => {
    const drop = dropAgainstSeed(entry)
    const badge = personalBestBadge(entry, bests)
    const state = pending.get(entry.id)?.state
    const level = shownLevel(entry, standards, state !== undefined)
    if (drop === null && !badge && !level && !state) return null
    return (
      <div className="flex flex-wrap items-center gap-sm">
        {drop === null ? null : <Drop deltaCs={drop} long={long} />}
        <PersonalBestBadge badge={badge} />
        <StandardLevelBadge code={level} lookups={lookups} />
        <PendingMark state={state} />
      </div>
    )
  }
  const editButton = (entry: Entry) =>
    canEdit ? (
      <button
        type="button"
        onClick={() => sheet.open(entry.id)}
        aria-label={fill(m.editResultNamed, { event: eventLabel(entry.event_id) })}
        className={iconButtonClass}
      >
        <Pencil size={20} aria-hidden="true" />
      </button>
    ) : null

  // Editors only: the page gives away age group and gender (ADR 0002).
  // `event` overrides the name in the label, e.g. to add the course, which the event's name leaves
  // out (as the card's own label does via titleOf).
  const standardsLink = (
    entry: Entry,
    label = m.standardsForSwimNamed,
    className = '',
    event = eventLabel(entry.event_id),
  ) =>
    canEdit && hasStandards(entry, isRelay(entry, lookups), pending.has(entry.id)) ? (
      <Link
        to={`/entries/${entry.id}/standards`}
        aria-label={fill(label, { event })}
        className={`${iconButtonClass} ${className}`}
      >
        <ListOrdered size={20} aria-hidden="true" />
      </Link>
    ) : null
  // Before the pencil, so the pencil keeps the edge.
  // Nothing for a non-editor, so no empty flex item adds a gap under the outcome.
  const rowActions = (entry: Entry, withStandards: boolean) =>
    canEdit ? (
      <span className="flex items-center gap-xxs">
        {withStandards ? standardsLink(entry) : null}
        {editButton(entry)}
      </span>
    ) : null

  const byMeet = () =>
    [...groupBy(shown, (entry) => entry.meet_id).values()]
      .sort((a, b) => b[0]!.meet.start_date.localeCompare(a[0]!.meet.start_date))
      .map((meetEntries) => {
        const meet = meetEntries[0]!.meet
        return (
          <section key={meet.id} className="flex flex-col gap-xs">
            <div className="flex flex-wrap items-center gap-xs py-xs">
              <Link to={`/meets/${meet.id}`} className="type-heading-3 text-heading no-underline">
                <h2 className="type-heading-3">{pick(meet.name, meet.name_zh)}</h2>
              </Link>
              <CourseBadge code={meet.course_code} lookups={lookups} />
              <span className="type-body-sm text-muted">{formatDateRange(meet.start_date, meet.end_date, lang)}</span>
            </div>
            <ol className="overflow-hidden rounded-card border border-hairline bg-card">
              {[...meetEntries].sort(byMeetOrder).map((entry) => {
                const relay = isRelay(entry, lookups)
                const note = notes(entry)
                return (
                  <li key={entry.id} className="flex flex-col gap-sm border-t border-hairline p-md first:border-t-0">
                    <div className="flex items-start gap-md">
                      {relay ? <RelayTile /> : null}
                      <div className="flex min-w-0 flex-1 flex-col gap-xxs">
                        <span className="flex flex-wrap items-center gap-xs">
                          <span className="type-title text-heading">{eventLabel(entry.event_id)}</span>
                          {relay ? <RelayBadge /> : null}
                        </span>
                        <span className="type-caption text-muted">
                          {name(lookups.round.get(entry.round_code))} · {formatDay(entry.swim_date, lang)}
                        </span>
                      </div>
                      <Outcome entry={entry} relay={relay} />
                    </div>
                    {canEdit ? (
                      <div className="flex items-center justify-between gap-sm">
                        {badges(entry, true) ?? <span />}
                        {rowActions(entry, true)}
                      </div>
                    ) : (
                      badges(entry, true)
                    )}
                    {note ? (
                      <div className="flex items-center gap-xs type-caption text-secondary">
                        {relay ? <Users size={16} aria-hidden="true" className="flex-none text-muted" /> : null}
                        <span>{note}</span>
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })

  // One event's results as a list row; `linkMeet` is off on the card, where the whole card is a
  // button, so the card's latest-result row gets no meet link and no standards link: those are in
  // its modal. The card's header links the personal best's standards instead.
  const eventRow = (entry: Entry, relay: boolean, linkMeet: boolean) => {
    const note = notes(entry)
    const meetLine = `${formatDate(entry.swim_date, lang)} · ${pick(entry.meet.name, entry.meet.name_zh)}`
    return (
      <div className="flex items-start gap-md">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-xs">
          {linkMeet ? (
            <Link to={`/meets/${entry.meet.id}`} className="type-body-sm text-secondary no-underline">
              {meetLine}
            </Link>
          ) : (
            <span className="type-body-sm text-secondary">{meetLine}</span>
          )}
          {entry.round_code === TIMED_FINAL ? null : (
            <span className="type-caption text-muted">{name(lookups.round.get(entry.round_code))}</span>
          )}
          {badges(entry, false)}
          {note ? <span className="type-caption text-secondary">{note}</span> : null}
        </div>
        <div className="flex flex-col items-end gap-xs">
          <Outcome entry={entry} relay={relay} />
          {rowActions(entry, linkMeet)}
        </div>
      </div>
    )
  }

  const eventGroups = groupBy(shown, (entry) => entry.event_id)
  const titleOf = (id: number, entries: readonly Entry[]) => `${eventLabel(id)} ${entries[0]!.meet.course_code}`

  const byEvent = () => {
    const order = (id: number) => {
      const event = lookups.event.get(id)
      return [
        lookups.course.get(event?.course_code ?? '')?.sort_order ?? 0,
        lookups.stroke.get(event?.stroke_code ?? '')?.sort_order ?? 0,
        event?.distance ?? 0,
      ]
    }
    return [...eventGroups.entries()]
      .sort(([a], [b]) => {
        const [x, y] = [order(a), order(b)]
        return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!
      })
      .map(([id, eventEntries]) => {
        const relay = isRelay(eventEntries[0]!, lookups)
        const best = bests.best.get(id)
        // The personal best may be filtered out of the card's own results, so look in all of them.
        const bestEntry = best && entries.find((entry) => entry.id === best.entryId)
        const latest = newestFirst(eventEntries)[0]!
        return (
          // The whole card opens the event's details; the content sits over the button and lets taps
          // through, except on the edit button and the personal best's standards link.
          <section
            key={id}
            className="relative overflow-hidden rounded-card border border-hairline bg-card has-[>button:hover]:bg-canvas"
          >
            <button
              type="button"
              onClick={() => details.open(String(id), ['history'])}
              aria-label={fill(m.showDetailsNamed, { event: titleOf(id, eventEntries) })}
              className="absolute inset-0 cursor-pointer rounded-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            />
            <div className="pointer-events-none relative">
              <div className="flex flex-wrap items-center gap-xs border-b border-hairline p-md">
                {relay ? <RelayTile /> : null}
                <h2 className="type-heading-3">{eventLabel(id)}</h2>
                <CourseBadge code={eventEntries[0]!.meet.course_code} lookups={lookups} />
                {relay ? (
                  <>
                    <RelayBadge />
                    <span className="basis-full type-caption text-muted">{m.relaysNeverCount}</span>
                  </>
                ) : (
                  <div className="ml-auto flex items-center gap-xs">
                    <div className="flex flex-col items-end">
                      <span className="type-eyebrow text-muted uppercase">{m.personalBest}</span>
                      {best ? (
                        <span className="type-title tabular text-heading">{formatTime(best.timeCs)}</span>
                      ) : (
                        <span aria-label={m.noneYet} className="type-title text-faint">
                          —
                        </span>
                      )}
                    </div>
                    {bestEntry
                      ? standardsLink(
                          bestEntry,
                          m.standardsForBestNamed,
                          'pointer-events-auto',
                          titleOf(id, eventEntries),
                        )
                      : null}
                  </div>
                )}
              </div>
              <div className="p-md [&_button]:pointer-events-auto">{eventRow(latest, relay, false)}</div>
            </div>
          </section>
        )
      })
  }

  const detailsId = Number(details.value)
  const detailsEntries = details.value ? eventGroups.get(detailsId) : undefined
  const detailsModal = () => {
    if (!detailsEntries) return null
    const id = detailsId
    const relay = isRelay(detailsEntries[0]!, lookups)
    // A relay's results start open: it has no chart above them.
    const history = params.get('history')
    const historyOpen = history === null ? relay : history === '1'
    const toggleHistory = () => details.setExtra('history', !historyOpen === relay ? null : historyOpen ? '0' : '1')
    const best = bests.best.get(id)
    const title = titleOf(id, detailsEntries)
    // A relay time is the team's, so it has no history to chart.
    const points = relay ? [] : chartPointsOf(detailsEntries, bests)
    const close = () => details.close(['history'])
    return (
      <Modal
        title={title}
        onClose={close}
        actions={
          <button type="button" onClick={close} className={buttonClass('secondary')}>
            {m.close}
          </button>
        }
      >
        {relay ? (
          <span className="type-caption text-muted">{m.relaysNeverCount}</span>
        ) : (
          <>
            <span className="flex items-baseline justify-between gap-sm">
              <span className="type-eyebrow text-muted uppercase">{m.personalBest}</span>
              {best ? (
                <span className="type-title tabular text-heading">{formatTime(best.timeCs)}</span>
              ) : (
                <span aria-label={m.noneYet} className="type-title text-faint">
                  —
                </span>
              )}
            </span>
            {best ? <ConvertedTimes eventId={id} cs={best.timeCs} lookups={lookups} /> : null}
            {points.length === 0 ? null : <span className="type-caption text-muted">{m.conversionNote}</span>}
            {points.length === 0 ? (
              <p className="type-caption text-muted">{m.noChartYet}</p>
            ) : (
              <TimeChart event={title} points={points} />
            )}
          </>
        )}
        <button
          type="button"
          onClick={toggleHistory}
          aria-expanded={historyOpen}
          aria-controls={historyId}
          className="flex items-center justify-between gap-sm border-t border-hairline pt-sm type-title text-heading"
        >
          {fill(m.allResultsCount, { count: detailsEntries.length })}
          <ChevronDown
            size={20}
            aria-hidden="true"
            className={`flex-none transition-transform ${historyOpen ? 'rotate-180' : ''}`}
          />
        </button>
        <ol id={historyId} hidden={!historyOpen}>
          {newestFirst(detailsEntries).map((entry) => {
            // Only a time that was simply swum is worth converting.
            const time = entry.result?.status_code === SWUM ? shownTime(entry) : null
            return (
              <li
                key={entry.id}
                className="flex flex-col gap-xs border-t border-hairline py-sm first:border-t-0 first:pt-0"
              >
                {eventRow(entry, relay, true)}
                {time ? <ConvertedTimes eventId={entry.event_id} cs={time.cs} lookups={lookups} /> : null}
              </li>
            )
          })}
        </ol>
      </Modal>
    )
  }

  return (
    <>
      <Segmented
        label={m.groupResults}
        value={group}
        onChange={(value) => set('group', value)}
        options={[
          { value: 'meet', label: m.byMeet },
          { value: 'event', label: m.byEvent },
        ]}
      />
      <div className="flex flex-wrap gap-xs">
        <FilterSelect
          label={m.filterCourse}
          value={course}
          onChange={(value) => set('course', value)}
          options={[all, ...lookups.courses.map((c) => ({ value: c.code, label: c.code }))]}
        />
        <FilterSelect
          label={m.filterStroke}
          value={stroke}
          onChange={(value) => set('stroke', value)}
          options={[all, ...lookups.strokes.map((s) => ({ value: s.code, label: name(s) }))]}
        />
        <FilterSelect
          label={m.filterSeason}
          value={season}
          onChange={(value) => set('season', value)}
          options={[all, ...seasons.map((year) => ({ value: String(year), label: seasonLabel(year) }))]}
        />
        {eventId === ALL ? null : (
          <button type="button" onClick={() => set('only', ALL)} className={buttonClass('secondary')}>
            {fill(m.labelValue, { label: m.filterEvent, value: eventLabel(Number(eventId)) })}
            <X size={18} aria-label={m.clearFilters} />
          </button>
        )}
      </div>
      {shown.length === 0 ? (
        <EmptyState
          icon={ListFilter}
          title={m.noMatchTitle}
          action={
            filtered ? (
              <button
                type="button"
                onClick={() => setParams(group === 'event' ? { group } : {}, { replace: true, preventScrollReset: true })}
                className={buttonClass('primary')}
              >
                {m.clearFilters}
              </button>
            ) : null
          }
        >
          {m.noMatchBody}
        </EmptyState>
      ) : (
        <div className="grid items-start gap-md lg:grid-cols-2">{group === 'event' ? byEvent() : byMeet()}</div>
      )}
      {detailsModal()}
      {timeEntrySheet}
    </>
  )
}
