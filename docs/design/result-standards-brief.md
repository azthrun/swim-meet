# Design brief: Result standards page (#30)

For a Claude Design draft on the "Swim Meet" canvas. Use the DreamBig system and the existing
components (`docs/design/canvas/Components.dc.html`). Light mode only. Phone first (390 wide),
plus one desktop artboard. Give each phone artboard in EN, and a 中文 version of the main state.

## What it is

A page for **one swim** that shows where its official time sits among every standard that
applies: the motivational standards (B–AAAA) and any upcoming championship standards (Gulf AG
Champs, TAGS). Only the swimmer's **editors** see it, because it reveals age group and gender.

## Artboards

### 1. Entry point: the link on a result (editor)

The new icon button goes next to the existing pencil. It appears only on official, swum,
individual results. Show it on three artboards, each with an edited copy of the existing one:
- `SwimmerResultsEditor`, a by-meet row
- `SwimmerResultsByEvent`, a row in the event details modal
- `MeetEditor`, an entry card

Clicking the row or card still opens time entry, so the link needs its own tap target.
- Suggested: a 44px IconButton (ghost) with Lucide `ListOrdered`.
- Accessible label: "Standards for this swim" / "本次成绩的达标情况".
- Show one row without the icon (a DQ or live-only time) for contrast.

### 2. Standards page: default state

- **Header**
  - Back arrow.
  - Title: "Standards" / "达标情况".
  - Below the title, a summary of the swim: event ("50 Free SCY"), the official time large and tabular, then the meet name and date in the muted style.
- **Card: Motivational standards** / 激励标准
  - Subtitle: "Boys 11–12 · age on the meet's first day" / "男子 11–12 岁 · 按比赛首日年龄".
- **Card: 2026 Gulf Short Course Age Group Championships** / 2026 Gulf 短池年龄组锦标赛
  - Subtitle: "Boys 11–12 · age on Dec 4, 2026".
  - Rows: Qualifying / 达标 and Bonus / 附加. Bonus is usually the slower one, so it may come first.
- **Card: 2027 Short Course TAGS** / 2027 得州年龄组锦标赛（短池）
  - Subtitle shows its own date. The age group may differ from the motivational card, so show a case where it does: 11–12 for motivational, 13–14 for TAGS.

Inside each card:
- Rows run fastest to slowest.
- Each row shows the standard name, the standard time (tabular) and a status.
  - Reached: a check plus how far under, e.g. "✓ 0.46 under" / "✓ 快 0.46".
  - Not reached: "1.84 to go" / "还差 1.84".
  - Statuses are text plus icon, not colour alone.
- A highlighted **This swim** / 本次成绩 row with the swim's time sits in order between the standards, the way "Best time" does in the reference screenshot.
- If the swim is faster than every standard, the This swim row sits at the top. If it is slower than every standard, it sits at the bottom.

### 3. States (one artboard)

- Loading: skeleton cards.
- Only the motivational card: no upcoming championship in this course.
- Missing birth date or gender: a status block, "Add a birth date and gender in swimmer settings to see standards" / "在选手设置中填写出生日期和性别后即可查看", with a button to Settings.
- Failed to load: the existing failed-to-load block.

### 4. Desktop

The same page as one centred column of cards, max width as on `SwimmerDesktop`.

## Copy and terms

- Follow GLOSSARY.md: say "standard", never "cut" or "qualifier".
- Championship names come from the database (name_en / name_zh).
- Times use the app's tabular format (`--font-features-tabular`).

## Out of scope

- Non-editor view.
- Personal Bests grid changes.
- Relays.
- Qualifying windows.
