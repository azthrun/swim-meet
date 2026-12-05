import { ChevronLeft, CircleCheck, CircleDashed, ListOrdered, Settings, UserPen } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { EditorGate } from '../components/EditorGate'
import { CONTAINER } from '../components/Layout'
import { CourseBadge, LoadFailed, useEventLabel } from '../components/swim'
import { Bar, buttonClass, EmptyState, iconButtonClass } from '../components/ui'
import {
  useEntry,
  useLookups,
  useResultStandards,
  useStandardsLookups,
  useSwimmerPrivate,
  useSwimmers,
  type Entry,
  type Lookups,
  type StandardsLookups,
  type Swimmer,
} from '../data/queries'
import { useI18n } from '../i18n/I18nContext'
import { formatDay, formatFullDate } from '../lib/dates'
import { isRelay } from '../lib/entries'
import { canEditEntries, canManageSwimmer } from '../lib/permissions'
import { hasStandards, resultStandardCards, type StandardsCard, type StandardStatus } from '../lib/resultStandards'
import { formatTime } from '../lib/time'
import { NotFoundState } from './NotFound'

// Phone: name | time | status, status right-aligned. Desktop: wider name and time, status left.
const ROW = 'grid grid-cols-[minmax(0,1fr)_72px_116px] items-center gap-x-sm px-md md:grid-cols-[200px_104px_1fr]'

/** "0.46 under" / "快 0.46", the figure in bold: the message is split around its {delta}. */
function StatusWords({ status }: { status: StandardStatus }) {
  const { m } = useI18n()
  const [before = '', after = ''] = (status.met ? m.standardUnder : m.standardToGo).split('{delta}')
  return (
    <span>
      {before}
      <span className="font-semibold">{formatTime(status.deltaCs)}</span>
      {after}
    </span>
  )
}

function Card({ card, lookups, names }: { card: StandardsCard; lookups: Lookups; names: StandardsLookups }) {
  const { m, lang, fill, name } = useI18n()
  const ageGroup = names.ageGroup.get(card.ageGroupCode)
  const ages = !ageGroup
    ? ''
    : ageGroup.min_age === 0
      ? fill(m.ageAndUnder, { max: ageGroup.max_age })
      : fill(m.ageRange, { min: ageGroup.min_age, max: ageGroup.max_age })
  const group = fill(m.standardsGroup, { gender: card.genderCode === 'F' ? m.girls : m.boys, ages })
  const championship = card.championshipCode === null ? undefined : names.championship.get(card.championshipCode)
  const standardName = (code: string) =>
    card.championshipCode === null ? name(lookups.level.get(code)) : name(names.kind.get(code))

  return (
    <section className="overflow-hidden rounded-card border border-hairline bg-card">
      <div className="flex flex-col gap-xxs p-md">
        <h2 className="type-title text-heading">
          {card.championshipCode === null ? m.motivationalStandards : name(championship)}
        </h2>
        <span className="type-caption text-muted">
          {card.championshipCode === null
            ? fill(m.basisMeetFirstDay, { group })
            : fill(m.basisOnDate, { group, date: formatFullDate(card.ageOn, lang) })}
        </span>
      </div>
      <ol>
        {card.lines.map((line) =>
          line.kind === 'swim' ? (
            <li
              key="swim"
              aria-current="true"
              aria-label={fill(m.thisSwimTime, { time: formatTime(line.timeCs) })}
              className={`${ROW} min-h-[52px] border-t border-hairline shadow-[inset_3px_0_0_var(--color-primary)]`}
            >
              <span className="type-body-sm font-bold text-heading">{m.thisSwim}</span>
              <span className="text-right type-title tabular text-heading">{formatTime(line.timeCs)}</span>
              <span />
            </li>
          ) : (
            <li key={line.code} className={`${ROW} min-h-12 border-t border-hairline`}>
              <span className="type-body-sm font-semibold text-ink">{standardName(line.code)}</span>
              <span className="text-right type-body-md tabular text-ink">{formatTime(line.timeCs)}</span>
              <span
                className={`inline-flex items-center justify-end gap-xxs type-caption tabular md:justify-start ${
                  line.status.met ? 'text-ink' : 'text-muted'
                }`}
              >
                {line.status.met ? (
                  <CircleCheck size={16} aria-hidden="true" className="flex-none text-accent-green" />
                ) : (
                  <CircleDashed size={16} aria-hidden="true" className="flex-none text-faint" />
                )}
                <StatusWords status={line.status} />
              </span>
            </li>
          ),
        )}
      </ol>
    </section>
  )
}

/** Skeleton cards in the style of ListSkeleton, shaped like standards cards. */
function CardsSkeleton() {
  const { m } = useI18n()
  return (
    <div aria-busy="true" className="flex flex-col gap-md">
      <p role="status" className="type-caption text-muted">
        {m.loading}
      </p>
      {[6, 2].map((rows) => (
        <div key={rows} className="flex flex-col gap-sm rounded-card border border-hairline bg-card p-md">
          <Bar className="h-5 w-3/5 bg-hairline" />
          <Bar className="h-[14px] w-1/2 bg-canvas" />
          {Array.from({ length: rows }, (_, i) => (
            <span key={i} className="flex gap-sm">
              <Bar className="h-5 flex-1 bg-canvas" />
              <Bar className="h-5 w-1/5 bg-canvas" />
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

function Cards({ entry, lookups, swimmer }: { entry: Entry; lookups: Lookups; swimmer: Swimmer | undefined }) {
  const { m } = useI18n()
  const { userId, access } = useAuth()
  const eligible = hasStandards(entry, isRelay(entry, lookups))
  const rows = useResultStandards(userId, entry.id, eligible)
  const names = useStandardsLookups(eligible)
  // Only asked once the database has measured the swim against nothing: is it missing them?
  const empty = rows.data?.length === 0
  const profile = useSwimmerPrivate(empty ? userId : undefined, entry.swimmer_id)

  const noStandards = (
    <EmptyState icon={ListOrdered} title={m.noStandardsTitle}>
      {m.noStandardsBody}
    </EmptyState>
  )
  if (!eligible) return noStandards

  const failed = [rows, names, profile].filter((query) => query.isError)
  if (failed.length > 0) return <LoadFailed onRetry={() => failed.forEach((query) => void query.refetch())} />
  if (!rows.data || !names.data) return <CardsSkeleton />

  const cards = resultStandardCards(rows.data)
  if (cards.length > 0) {
    return (
      <>
        {cards.map((card) => (
          <Card key={card.championshipCode ?? 'motivational'} card={card} lookups={lookups} names={names.data} />
        ))}
      </>
    )
  }
  if (profile.data === undefined) return <CardsSkeleton />
  if (!profile.data?.date_of_birth || !profile.data.gender_code) {
    // Only the owner or an admin may open swimmer settings; a shared editor is told to ask them.
    if (!canManageSwimmer(access, entry.swimmer_id)) {
      return <EmptyState icon={UserPen} title={m.standardsNeedProfileOwner} />
    }
    return (
      <EmptyState
        icon={UserPen}
        title={m.standardsNeedProfile}
        action={
          swimmer ? (
            <Link to={`/swimmers/${swimmer.slug}/settings`} className={buttonClass('primary', 'lg')}>
              <Settings size={18} aria-hidden="true" />
              {m.settings}
            </Link>
          ) : null
        }
      />
    )
  }
  return noStandards
}

function Summary({ entry, lookups }: { entry: Entry; lookups: Lookups }) {
  const { m, lang, pick } = useI18n()
  const eventLabel = useEventLabel(lookups)
  const official = entry.result?.official_time_cs ?? null
  return (
    <div className="flex flex-col gap-xxs">
      <span className="flex items-center gap-xs">
        <span className="type-title text-heading">{eventLabel(entry.event_id)}</span>
        <CourseBadge code={entry.meet.course_code} lookups={lookups} />
      </span>
      {official === null ? null : (
        <>
          <span className="pt-xs type-eyebrow text-muted uppercase">{m.officialTime}</span>
          <span className="type-display-2 tabular text-heading md:type-display-1">{formatTime(official)}</span>
        </>
      )}
      <span className="type-body-sm text-muted">
        {pick(entry.meet.name, entry.meet.name_zh)} · {formatDay(entry.swim_date, lang)}
      </span>
    </div>
  )
}

/** Where one swim sits among the motivational and championship standards. Editors only (ADR 0002). */
export function ResultStandards() {
  const { entryId = '' } = useParams()
  const { m } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const lookups = useLookups()
  const swimmers = useSwimmers()
  const entry = useEntry(entryId)
  const swimmer = swimmers.data?.find((s) => s.id === entry.data?.swimmer_id)

  // Back to exactly where the link was tapped; opened from a link, to the swimmer's results,
  // waiting for the entry and swimmers if they are still loading. Home only if the swimmer is not found.
  // The current location key, null once unmounted: a pending back only navigates if still here.
  const currentKey = useRef<string | null>(location.key)
  const backPending = useRef(false)
  useEffect(() => {
    currentKey.current = location.key
    return () => {
      currentKey.current = null
    }
  }, [location.key])
  const back = async () => {
    if (location.key !== 'default') return navigate(-1)
    if (backPending.current) return
    backPending.current = true
    const key = location.key
    try {
      const [swimmerId, list] = await Promise.all([
        entry.data !== undefined ? entry.data?.swimmer_id : entry.refetch().then((r) => r.data?.swimmer_id),
        swimmers.data ?? swimmers.refetch().then((r) => r.data),
      ])
      if (currentKey.current !== key) return
      const found = list?.find((s) => s.id === swimmerId)
      navigate(found ? `/swimmers/${found.slug}/results` : '/', { replace: true })
    } finally {
      backPending.current = false
    }
  }

  let summary: ReactNode = (
    <div className="flex flex-col gap-xs">
      <Bar className="h-6 w-2/5 bg-hairline" />
      <Bar className="h-12 w-1/3 bg-hairline" />
      <Bar className="h-4 w-3/5 bg-canvas" />
    </div>
  )
  let body: ReactNode = <CardsSkeleton />
  if (entry.isError || lookups.isError) {
    summary = null
    body = (
      <LoadFailed
        onRetry={() => {
          for (const query of [entry, lookups]) if (query.isError) void query.refetch()
        }}
      />
    )
  } else if (entry.data === null) {
    summary = null
    body = <NotFoundState title={m.entryNotFoundTitle} body={m.entryNotFoundBody} />
  } else if (entry.data && lookups.data) {
    const data = entry.data
    summary = <Summary entry={data} lookups={lookups.data} />
    body = <Cards entry={data} lookups={lookups.data} swimmer={swimmer} />
  }
  const editable = entry.data ? (access: Parameters<typeof canEditEntries>[0]) => canEditEntries(access, entry.data!.swimmer_id) : undefined

  return (
    <>
      <div className="flex-none border-b border-hairline bg-card">
        <div className={`flex flex-col gap-sm px-md pt-sm pb-lg ${CONTAINER}`}>
          <div className="-ml-sm flex items-center gap-xs">
            <button type="button" onClick={back} aria-label={m.back} className={iconButtonClass}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <h1 className="flex-1 type-heading-2 text-heading">{m.standards}</h1>
          </div>
          {/* The swim is public; only the standards below give away age group and gender. */}
          {summary}
        </div>
      </div>
      <EditorGate allowed={editable}>
        <main className={`flex flex-1 flex-col gap-md p-md ${CONTAINER}`}>{body}</main>
      </EditorGate>
    </>
  )
}
