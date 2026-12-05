# Result standards page (#30)

Added to the "Swim Meet" canvas on 2026-12-04 from `../result-standards-brief.md`. The markup is
here as `Standards*.dc.html` / `SwimStandards*.dc.html`; this file records the decisions in words.

| Artboard | What it shows |
|---|---|
| StandardsEntryResults | Results by meet (editor) with the new button |
| StandardsEntryByEvent | Results by event, event details modal open (editor) |
| StandardsEntryMeet | Meet (editor) cards with the new button |
| SwimStandards, SwimStandardsZh | The page, main state, EN / 中文 |
| SwimStandardsStates | Loading · motivational only · missing birth date or gender · failed to load |
| SwimStandardsDesktop | Desktop, one centred column |
| StandardsComponents | The composed pieces below |

## Entry point (editors only)

- DreamBig IconButton, Lucide `ListOrdered`, `on-light`, 44px. Its own tap target: a row or card
  tap still opens what it opened before (time entry; on a by-event card, the event details).
- Label: "Standards for this swim" / "本次成绩的达标情况"; the aria-label adds the event
  ("Standards for this swim: 50 Freestyle").
- Shown only on **official, swum, individual** results. Live-only, DQ / No Show / Scratched and
  relays get no button; the slot collapses.
- Results rows and the event details modal: before the pencil, so the pencil keeps the edge
  (`gap: --space-xxs`).
- Meet editor cards have no pencil (the card opens time entry). The button sits alone at the
  card's bottom right, in the drop row. The card becomes a `div` holding the link (title, Live /
  Official grid) plus that row, so no interactive element is nested in the link.
- Results › By event cards (added after this draft, at the owner's request): the same button in
  the card's header, right after the personal best time. It opens the page for the personal
  best's result, not the latest; same eligibility, so never on relay cards. Its own tap target
  over the card's button; the rest of the card (apart from the latest row's pencil) still opens the event details. aria-label
  "Standards for the personal best: {event}" / "个人最佳成绩的达标情况：{event}", with the
  course in {event}.

## Page

- App header, then a white band: back IconButton + h1 "Standards" / "达标情况" (`type-heading-2`).
- Swim summary: event (`type-title`) + course BadgePill; eyebrow "Official time" / "正式成绩";
  the time in `type-display-2` (desktop `type-display-1`) with `--font-features-tabular`; meet
  and date in `type-body-sm`, `text-muted`.
- Cards in this order: Motivational, then each upcoming championship for the course (soonest
  first).

### StandardsCard

White, `border-hairline`, `radius-card`. Header: title `type-title`; subtitle `type-caption`
`text-muted`.

| Card | EN subtitle | 中文 subtitle |
|---|---|---|
| Motivational standards / 激励标准 | Boys 11–12 · age on the meet's first day | 男子 11–12 岁 · 按比赛首日年龄 |
| {championship name from DB} | Boys 11–12 · age on Dec 4, 2026 | 男子 11–12 岁 · 按 2026年12月4日 年龄 |

The championship age date is the championship's `starts_on`, so the age group can differ from the
motivational card (sample: 11–12 for motivational, 13–14 for TAGS).

### Rows

- Fastest to slowest. Grid: name | time | status (phone `1fr 72px 116px`; desktop
  `200px 104px 1fr`, status left-aligned). Min height 48px, hairline between rows.
- Name `type-body-sm` semibold (AAAA … B; Qualifying / 达标, Bonus / 附加).
- Time `type-body-md`, tabular, right-aligned.
- Status `type-caption`, tabular, icon + words (never colour alone):
  - met: `CircleCheck` `accent-green`, text-body: "**0.46** under" / "快 **0.46**"
  - not met: `CircleDashed` `text-faint`, text-muted: "**1.84** to go" / "还差 **1.84**"
- A tie counts as met (to confirm against the DB rule).

### This swim row

Same white background as the other rows. Marked by a 3px inset `color-primary` bar on the left,
"This swim" / "本次成绩" in bold, the time in `type-title` tabular, `aria-current="true"`.
Placed by time among the standards: first when faster than all, last when slower than all; on a
tie it goes above the standard.

## States

- Loading: header with title + skeleton summary; "Loading…" caption and skeleton cards in the
  style of `ListSkeleton`.
- Motivational only: no upcoming championship for this course, so just the motivational card.
- Missing birth date or gender: EmptyState `UserPen`, "Add a birth date and gender in swimmer
  settings to see standards" / "在选手设置中填写出生日期和性别后即可查看"; primary Button `Settings`
  → swimmer settings.
- Failed to load: the existing `LoadFailed` block.

## Desktop

Header and summary band inside `--container-desktop`; one column of cards at the same width
(`CONTAINER` in `Layout.tsx`).

## Sample data on the canvas

50 Freestyle SCY, official 29.48, Shark Invitational, Sat Nov 14, 2026, Boys 11–12.
Motivational 11–12: AAAA 24.59, AAA 25.79, AA 26.99, A 28.09, BB 30.49, B 32.79.
2026 Gulf SC AG (age on Dec 4, 2026): Qualifying 27.89. 2027 SC TAGS (13–14, age on Mar 4, 2027;
sample date): Qualifying 23.09, Bonus 23.29.

## Open points

1. The seeded 2026 Gulf SC AG standards have no Bonus kind, so that card shows Qualifying only.
2. Bonus is slower than Qualifying, so fastest-to-slowest puts it after Qualifying (the brief said
   it "may come first").
3. The event is written "50 Freestyle" + course badge, as elsewhere in the app (brief: "50 Free SCY").
4. The 中文 copy says "选手设置", but the app's `swimmerSettings` string is "运动员设置". Pick one.
5. Uses the Lucide `CircleCheck` icon in place of a "✓" character.
